import { describe, expect, it } from 'vitest';
import { generateChartData } from '../../src/engine/chartData';
import { InvalidInputError } from '../../src/engine/errors';
import { createSeededRandom } from '../../src/engine/random';
import { DIFFICULTIES, type ChartSpec, type Difficulty } from '../../src/engine/types';

const EXPECTED_BAR_COUNTS: Readonly<Record<Difficulty, number>> = {
  easy: 3,
  medium: 5,
  hard: 8,
};

const HARD_MAX_SPREAD = 20;
const SAMPLE_SEED = 42;
const SEED_RANGE = 25;

const generate = (difficulty: Difficulty, seed = SAMPLE_SEED): ChartSpec =>
  generateChartData(createSeededRandom(seed), difficulty);

describe('generateChartData', () => {
  it.each(DIFFICULTIES)('generates the documented bar count for %s charts', (difficulty) => {
    expect(generate(difficulty).points).toHaveLength(EXPECTED_BAR_COUNTS[difficulty]);
  });

  it.each(DIFFICULTIES)('keeps %s labels unique and non-empty', (difficulty) => {
    const labels = generate(difficulty).points.map((point) => point.label);

    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) {
      expect(label.trim().length).toBeGreaterThan(0);
    }
  });

  it.each(DIFFICULTIES)('keeps %s values positive and distinct', (difficulty) => {
    for (let seed = 1; seed <= SEED_RANGE; seed += 1) {
      const values = generate(difficulty, seed).points.map((point) => point.value);

      expect(new Set(values).size).toBe(values.length);
      for (const value of values) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
      }
    }
  });

  it('keeps hard-chart values close together', () => {
    for (let seed = 1; seed <= SEED_RANGE; seed += 1) {
      const values = generate('hard', seed).points.map((point) => point.value);
      const spread = Math.max(...values) - Math.min(...values);

      expect(spread).toBeLessThanOrEqual(HARD_MAX_SPREAD);
    }
  });

  it('produces identical charts for the same seed', () => {
    expect(generate('medium', 7)).toEqual(generate('medium', 7));
  });

  it('produces different charts for different seeds', () => {
    expect(generate('medium', 7)).not.toEqual(generate('medium', 8));
  });

  it('sets chart metadata and accessible descriptions', () => {
    const chart = generate('easy');

    expect(chart.title.length).toBeGreaterThan(0);
    expect(chart.unitLabel).toBe('units');
    expect(chart.width).toBeGreaterThan(0);
    expect(chart.height).toBeGreaterThan(0);
    for (const point of chart.points) {
      expect(chart.description).toContain(point.label);
    }
  });

  it('throws for an unsupported difficulty', () => {
    const difficulty = 'extreme' as unknown as Difficulty;

    expect(() => generateChartData(createSeededRandom(1), difficulty)).toThrow(InvalidInputError);
  });
});
