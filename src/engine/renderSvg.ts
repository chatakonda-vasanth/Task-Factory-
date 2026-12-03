import { InvalidChartSpecError } from './errors';
import type { ChartSpec, DataPoint } from './types';

const MIN_CHART_DIMENSION = 160;
const BAR_GAP_RATIO = 0.3;
const TICK_COUNT = 4;
const MIN_AXIS_STEP = 1;
const COORDINATE_PRECISION = 100;
const AXIS_LABEL_OFFSET = 12;
const TEXT_BASELINE_OFFSET = 4;
const VALUE_LABEL_OFFSET = 8;
const CATEGORY_LABEL_OFFSET = 24;
const UNIT_LABEL_OFFSET = 16;
const TITLE_BASELINE = 36;
const NICE_STEPS: readonly number[] = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500];

const PADDING = { top: 72, right: 32, bottom: 80, left: 64 } as const;

const CHART_STYLE = [
  '<style>',
  '.cs-plot-background{fill:#f8fafc}',
  '.cs-grid-line{stroke:#e5e7eb;stroke-width:1}',
  '.cs-axis{stroke:#9ca3af;stroke-width:1}',
  '.cs-bar{fill:#2563eb}',
  '.cs-chart-title{font:600 16px sans-serif;fill:#111827}',
  '.cs-bar-label{font:12px sans-serif;fill:#1f2937}',
  '.cs-value-label{font:12px sans-serif;fill:#111827}',
  '.cs-axis-tick{font:11px sans-serif;fill:#6b7280}',
  '.cs-unit-label{font:12px sans-serif;fill:#374151}',
  '</style>',
].join('');

const XML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

interface BarGeometry {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface BarLayout {
  readonly point: DataPoint;
  readonly geometry: BarGeometry;
}

interface ChartLayout {
  readonly bars: readonly BarLayout[];
  readonly axisMax: number;
  readonly plotWidth: number;
  readonly plotHeight: number;
}

interface BarMetrics {
  readonly slotWidth: number;
  readonly barWidth: number;
  readonly plotHeight: number;
  readonly axisMax: number;
}

function escapeXml(input: string): string {
  return input.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function roundCoordinate(value: number): number {
  return Math.round(value * COORDINATE_PRECISION) / COORDINATE_PRECISION;
}

function computeAxisMax(maxValue: number): number {
  const minimumStep = Math.max(maxValue / TICK_COUNT, MIN_AXIS_STEP);
  const step = NICE_STEPS.find((candidate) => candidate >= minimumStep) ?? Math.ceil(minimumStep);
  return step * TICK_COUNT;
}

function createBarLayout(point: DataPoint, index: number, metrics: BarMetrics): BarLayout {
  const height = roundCoordinate((point.value / metrics.axisMax) * metrics.plotHeight);
  const x = roundCoordinate(
    PADDING.left + index * metrics.slotWidth + (metrics.slotWidth - metrics.barWidth) / 2,
  );
  const y = roundCoordinate(PADDING.top + metrics.plotHeight - height);

  return { point, geometry: { x, y, width: metrics.barWidth, height } };
}

function buildLayout(spec: ChartSpec): ChartLayout {
  const plotWidth = spec.width - PADDING.left - PADDING.right;
  const plotHeight = spec.height - PADDING.top - PADDING.bottom;
  const axisMax = computeAxisMax(Math.max(...spec.points.map((point) => point.value)));
  const slotWidth = plotWidth / spec.points.length;
  const metrics: BarMetrics = {
    slotWidth,
    barWidth: roundCoordinate(slotWidth * (1 - BAR_GAP_RATIO)),
    plotHeight,
    axisMax,
  };
  const bars = spec.points.map((point, index) => createBarLayout(point, index, metrics));

  return { bars, axisMax, plotWidth, plotHeight };
}

function renderBar(bar: BarLayout, layout: ChartLayout): string {
  const { point, geometry } = bar;
  const centerX = roundCoordinate(geometry.x + geometry.width / 2);
  const valueY = roundCoordinate(geometry.y - VALUE_LABEL_OFFSET);
  const labelY = roundCoordinate(PADDING.top + layout.plotHeight + CATEGORY_LABEL_OFFSET);
  const label = escapeXml(point.label);

  return [
    `<rect class="cs-bar" x="${geometry.x}" y="${geometry.y}" width="${geometry.width}" height="${geometry.height}" rx="2" data-label="${label}" />`,
    `<text class="cs-bar-label" x="${centerX}" y="${labelY}" text-anchor="middle">${label}</text>`,
    `<text class="cs-value-label" x="${centerX}" y="${valueY}" text-anchor="middle">${formatNumber(point.value)}</text>`,
  ].join('');
}

function renderGridLine(layout: ChartLayout, index: number): string {
  const ratio = index / TICK_COUNT;
  const y = roundCoordinate(PADDING.top + layout.plotHeight * (1 - ratio));
  const value = roundCoordinate(layout.axisMax * ratio);
  const right = roundCoordinate(PADDING.left + layout.plotWidth);

  return [
    `<line class="cs-grid-line" x1="${PADDING.left}" y1="${y}" x2="${right}" y2="${y}" />`,
    `<text class="cs-axis-tick" x="${PADDING.left - AXIS_LABEL_OFFSET}" y="${roundCoordinate(y + TEXT_BASELINE_OFFSET)}" text-anchor="end">${formatNumber(value)}</text>`,
  ].join('');
}

function renderGridLines(layout: ChartLayout): string {
  return Array.from({ length: TICK_COUNT + 1 }, (_unused, index) =>
    renderGridLine(layout, index),
  ).join('');
}

function renderAxisFrame(spec: ChartSpec, layout: ChartLayout): string {
  const bottom = roundCoordinate(PADDING.top + layout.plotHeight);
  const right = roundCoordinate(PADDING.left + layout.plotWidth);

  return [
    `<line class="cs-axis" x1="${PADDING.left}" y1="${PADDING.top}" x2="${PADDING.left}" y2="${bottom}" />`,
    `<line class="cs-axis" x1="${PADDING.left}" y1="${bottom}" x2="${right}" y2="${bottom}" />`,
    `<text class="cs-unit-label" x="${PADDING.left}" y="${PADDING.top - UNIT_LABEL_OFFSET}">${escapeXml(spec.unitLabel)}</text>`,
  ].join('');
}

function assertValidDataPoint(point: DataPoint): void {
  if (point.label.trim().length === 0) {
    throw new InvalidChartSpecError('Data point label must not be empty.');
  }

  if (!Number.isFinite(point.value)) {
    throw new InvalidChartSpecError(`Data point "${point.label}" has a non-finite value.`);
  }

  if (point.value < 0) {
    throw new InvalidChartSpecError(`Data point "${point.label}" has a negative value.`);
  }
}

function assertValidDimensions(spec: ChartSpec): void {
  const isValid =
    Number.isFinite(spec.width) &&
    Number.isFinite(spec.height) &&
    spec.width >= MIN_CHART_DIMENSION &&
    spec.height >= MIN_CHART_DIMENSION;

  if (!isValid) {
    throw new InvalidChartSpecError(
      `Chart dimensions must be at least ${String(MIN_CHART_DIMENSION)} by ${String(MIN_CHART_DIMENSION)}.`,
    );
  }
}

function assertValidChartSpec(spec: ChartSpec): void {
  if (spec.title.trim().length === 0) {
    throw new InvalidChartSpecError('Chart title must not be empty.');
  }

  if (spec.description.trim().length === 0) {
    throw new InvalidChartSpecError('Chart description must not be empty.');
  }

  if (spec.unitLabel.trim().length === 0) {
    throw new InvalidChartSpecError('Chart unit label must not be empty.');
  }

  assertValidDimensions(spec);

  if (spec.points.length === 0) {
    throw new InvalidChartSpecError('Chart requires at least one data point.');
  }

  for (const point of spec.points) {
    assertValidDataPoint(point);
  }
}

/**
 * Renders a chart specification as a self-contained SVG document.
 *
 * The output embeds `<title>` and `<desc>` elements referenced through
 * `aria-labelledby`, so screen readers can announce chart meaning and values.
 *
 * @param spec - Chart to render.
 * @returns SVG markup string including accessibility metadata.
 * @throws {InvalidChartSpecError} When the specification is empty or holds invalid values.
 */
export function renderChartSvg(spec: ChartSpec): string {
  assertValidChartSpec(spec);
  const layout = buildLayout(spec);
  const bars = layout.bars.map((bar) => renderBar(bar, layout)).join('');
  const titleId = 'cs-chart-title';
  const descriptionId = 'cs-chart-desc';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${spec.width} ${spec.height}" width="${spec.width}" height="${spec.height}" role="img" aria-labelledby="${titleId} ${descriptionId}" class="chartsight-chart">`,
    `<title id="${titleId}">${escapeXml(spec.title)}</title>`,
    `<desc id="${descriptionId}">${escapeXml(spec.description)}</desc>`,
    CHART_STYLE,
    `<text class="cs-chart-title" x="${PADDING.left}" y="${TITLE_BASELINE}">${escapeXml(spec.title)}</text>`,
    `<rect class="cs-plot-background" x="${PADDING.left}" y="${PADDING.top}" width="${layout.plotWidth}" height="${layout.plotHeight}" />`,
    renderGridLines(layout),
    renderAxisFrame(spec, layout),
    bars,
    '</svg>',
  ].join('');
}
