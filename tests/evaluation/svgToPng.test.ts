import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ImageConversionError,
  PNG_TARGET_WIDTH,
  svgToPngBase64,
} from '../../src/evaluation/svgToPng';

/** Source marker the mocked image treats as a load failure. */
const BROKEN_SOURCE = 'not-an-svg';

/** Image element stand-in that settles as soon as `src` is assigned. */
class MockImage {
  /** Instances created by the code under test. */
  static readonly instances: MockImage[] = [];

  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 720;
  naturalHeight = 420;
  requestedSource = '';

  constructor() {
    MockImage.instances.push(this);
  }

  set src(value: string) {
    this.requestedSource = value;

    queueMicrotask(() => {
      if (value.includes(BROKEN_SOURCE)) {
        this.onerror?.();
        return;
      }

      this.onload?.();
    });
  }

  get src(): string {
    return this.requestedSource;
  }
}

/** Canvas stand-in recording the size the code under test chooses. */
interface FakeCanvas {
  width: number;
  height: number;
  getContext: () => CanvasRenderingContext2D | null;
  toDataURL: () => string;
}

/** Canvas double together with the drawing spies it records. */
interface CanvasHarness {
  readonly canvas: FakeCanvas;
  readonly fillRect: ReturnType<typeof vi.fn>;
  readonly drawImage: ReturnType<typeof vi.fn>;
}

/**
 * Replaces `document.createElement` with a canvas double.
 *
 * @param withContext - Whether the canvas exposes a 2D context.
 * @returns The canvas double and its drawing spies.
 */
function installCanvas(withContext: boolean): CanvasHarness {
  const fillRect = vi.fn();
  const drawImage = vi.fn();
  const context = {
    fillStyle: '',
    fillRect,
    drawImage,
  } as unknown as CanvasRenderingContext2D;
  const canvas: FakeCanvas = {
    width: 0,
    height: 0,
    getContext: () => (withContext ? context : null),
    toDataURL: () => 'data:image/png;base64,QUJD',
  };

  vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLElement);

  return { canvas, fillRect, drawImage };
}

describe('svgToPngBase64', () => {
  beforeEach(() => {
    MockImage.instances.length = 0;
    vi.stubGlobal('Image', MockImage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rasterises the chart at the fixed width and strips the data URI prefix', async () => {
    const { canvas, fillRect, drawImage } = installCanvas(true);

    await expect(svgToPngBase64('<svg></svg>')).resolves.toBe('QUJD');

    expect(canvas.width).toBe(PNG_TARGET_WIDTH);
    expect(canvas.height).toBe(Math.round((PNG_TARGET_WIDTH * 420) / 720));
    expect(fillRect).toHaveBeenCalledWith(0, 0, PNG_TARGET_WIDTH, canvas.height);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(MockImage.instances[0]?.requestedSource).toContain('data:image/svg+xml');
  });

  it('reports a typed error when the SVG cannot be loaded', async () => {
    installCanvas(true);

    await expect(svgToPngBase64(BROKEN_SOURCE)).rejects.toBeInstanceOf(ImageConversionError);
  });

  it('reports a typed error when the browser has no 2D context', async () => {
    installCanvas(false);

    await expect(svgToPngBase64('<svg></svg>')).rejects.toThrow(/cannot rasterise/);
  });
});
