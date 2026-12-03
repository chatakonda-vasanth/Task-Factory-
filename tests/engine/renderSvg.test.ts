import { describe, expect, it } from 'vitest';
import { InvalidChartSpecError } from '../../src/engine/errors';
import { renderChartSvg } from '../../src/engine/renderSvg';
import type { ChartSpec } from '../../src/engine/types';

const DEFAULT_POINTS = [
  { label: 'North', value: 40 },
  { label: 'South', value: 70 },
  { label: 'East', value: 55 },
] as const;

const makeSpec = (overrides: Partial<ChartSpec> = {}): ChartSpec => ({
  title: 'Monthly sales by channel',
  description: 'Bar chart of monthly sales in units.',
  points: DEFAULT_POINTS,
  unitLabel: 'units',
  width: 720,
  height: 420,
  ...overrides,
});

const countBars = (svg: string): number => svg.split('class="cs-bar"').length - 1;

describe('renderChartSvg', () => {
  it('returns an SVG document', () => {
    const svg = renderChartSvg(makeSpec());

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
  });

  it('embeds title and description for accessibility', () => {
    const svg = renderChartSvg(makeSpec());

    expect(svg).toContain('<title id="cs-chart-title">Monthly sales by channel</title>');
    expect(svg).toContain('<desc id="cs-chart-desc">');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-labelledby="cs-chart-title cs-chart-desc"');
  });

  it('renders one bar per data point', () => {
    expect(countBars(renderChartSvg(makeSpec()))).toBe(DEFAULT_POINTS.length);
    expect(countBars(renderChartSvg(makeSpec({ points: [{ label: 'Solo', value: 1 }] })))).toBe(1);
  });

  it('renders bar values and category labels as text', () => {
    const svg = renderChartSvg(makeSpec());

    for (const point of DEFAULT_POINTS) {
      expect(svg).toContain(`data-label="${point.label}"`);
      expect(svg).toContain(`>${point.value}</text>`);
    }
  });

  it('escapes XML special characters in text and attributes', () => {
    const svg = renderChartSvg(
      makeSpec({
        title: 'Sales & <profit>',
        description: 'Channels "A" & "B"',
        points: [{ label: 'North & <East>', value: 10 }],
      }),
    );

    expect(svg).toContain('Sales &amp; &lt;profit&gt;');
    expect(svg).toContain('Channels &quot;A&quot; &amp; &quot;B&quot;');
    expect(svg).toContain('data-label="North &amp; &lt;East&gt;"');
    expect(svg).not.toContain('<profit>');
  });

  it('renders an accessible unit label and the visible chart title', () => {
    const svg = renderChartSvg(makeSpec());

    expect(svg).toContain('class="cs-unit-label"');
    expect(svg).toContain('class="cs-chart-title"');
  });

  it('renders zero-valued bars without failing', () => {
    const svg = renderChartSvg(makeSpec({ points: [{ label: 'None', value: 0 }] }));

    expect(countBars(svg)).toBe(1);
    expect(svg).toContain('>0</text>');
  });

  it('throws for an empty data set', () => {
    expect(() => renderChartSvg(makeSpec({ points: [] }))).toThrow(InvalidChartSpecError);
  });

  it('throws for a negative value', () => {
    expect(() => renderChartSvg(makeSpec({ points: [{ label: 'North', value: -1 }] }))).toThrow(
      InvalidChartSpecError,
    );
  });

  it('throws for a non-finite value', () => {
    expect(() =>
      renderChartSvg(makeSpec({ points: [{ label: 'North', value: Number.NaN }] })),
    ).toThrow(InvalidChartSpecError);
  });

  it('throws for an empty label', () => {
    expect(() => renderChartSvg(makeSpec({ points: [{ label: '   ', value: 10 }] }))).toThrow(
      InvalidChartSpecError,
    );
  });

  it('throws for empty metadata', () => {
    expect(() => renderChartSvg(makeSpec({ title: '' }))).toThrow(InvalidChartSpecError);
    expect(() => renderChartSvg(makeSpec({ description: '' }))).toThrow(InvalidChartSpecError);
    expect(() => renderChartSvg(makeSpec({ unitLabel: '' }))).toThrow(InvalidChartSpecError);
  });

  it('throws for chart dimensions below the minimum', () => {
    expect(() => renderChartSvg(makeSpec({ width: 10 }))).toThrow(InvalidChartSpecError);
    expect(() => renderChartSvg(makeSpec({ height: Number.NaN }))).toThrow(InvalidChartSpecError);
  });
});
