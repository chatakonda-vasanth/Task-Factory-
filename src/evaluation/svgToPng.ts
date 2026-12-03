/** Width every rasterised chart image is rendered at, in pixels. */
export const PNG_TARGET_WIDTH = 800;

/** Fallback aspect ratio used when the SVG reports no intrinsic size. */
const FALLBACK_ASPECT_RATIO = 0.6;

/** Raised when the browser cannot turn the SVG into a PNG. */
export class ImageConversionError extends Error {
  /**
   * @param message - Safe explanation shown to the user.
   */
  constructor(message = 'The chart image could not be prepared for the model.') {
    super(message);
    this.name = 'ImageConversionError';
  }
}

/**
 * Loads an SVG data URI into an image element.
 *
 * @param source - Data URI holding the SVG markup.
 * @returns Loaded image.
 */
function loadSvgImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = (): void => {
      resolve(image);
    };
    image.onerror = (): void => {
      reject(new ImageConversionError());
    };
    image.src = source;
  });
}

/**
 * Computes the rasterised height that keeps the chart's aspect ratio.
 *
 * @param image - Loaded SVG image.
 * @returns Height in pixels for {@link PNG_TARGET_WIDTH}.
 */
function scaledHeight(image: HTMLImageElement): number {
  const ratio =
    image.naturalWidth > 0 && image.naturalHeight > 0
      ? image.naturalHeight / image.naturalWidth
      : FALLBACK_ASPECT_RATIO;

  return Math.round(PNG_TARGET_WIDTH * ratio);
}

/**
 * Removes the `data:image/png;base64,` prefix from a canvas export.
 *
 * @param dataUrl - Data URI returned by the canvas.
 * @returns Bare base64 payload.
 */
function stripDataUriPrefix(dataUrl: string): string {
  const separator = dataUrl.indexOf(',');

  if (separator < 0) {
    throw new ImageConversionError();
  }

  return dataUrl.slice(separator + 1);
}

/**
 * Rasterises the generated SVG chart into a base64 PNG.
 *
 * The image is drawn on an opaque white canvas at a fixed width so multimodal
 * models receive a predictable, non-transparent picture.
 *
 * @param svg - Self-contained SVG markup from the engine.
 * @returns Base64 PNG without a data URI prefix.
 * @throws {ImageConversionError} When the SVG cannot be drawn.
 */
export async function svgToPngBase64(svg: string): Promise<string> {
  const image = await loadSvgImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement('canvas');

  canvas.width = PNG_TARGET_WIDTH;
  canvas.height = scaledHeight(image);

  const context = canvas.getContext('2d');

  if (context === null) {
    throw new ImageConversionError('This browser cannot rasterise the chart image.');
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  return stripDataUriPrefix(canvas.toDataURL('image/png'));
}
