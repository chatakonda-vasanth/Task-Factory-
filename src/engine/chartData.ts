import { InvalidInputError } from './errors';
import type { SeededRandom } from './random';
import { isDifficulty, type ChartSpec, type DataPoint, type Difficulty } from './types';

const CHART_WIDTH = 720;
const CHART_HEIGHT = 420;
const CHART_TITLE = 'Monthly sales by channel';
const UNIT_LABEL = 'units';

const SALES_CHANNELS = [
  'North',
  'South',
  'East',
  'West',
  'Central',
  'Online',
  'Retail',
  'Partner',
] as const;

interface DifficultyProfile {
  readonly barCount: number;
  readonly valueMin: number;
  readonly valueMax: number;
}

const DIFFICULTY_PROFILES: Readonly<Record<Difficulty, DifficultyProfile>> = {
  easy: { barCount: 3, valueMin: 20, valueMax: 95 },
  medium: { barCount: 5, valueMin: 30, valueMax: 140 },
  hard: { barCount: 8, valueMin: 45, valueMax: 58 },
};

function sampleDistinctValues(random: SeededRandom, profile: DifficultyProfile): readonly number[] {
  const pool = Array.from(
    { length: profile.valueMax - profile.valueMin + 1 },
    (_unused, index) => profile.valueMin + index,
  );

  if (profile.barCount > pool.length) {
    throw new InvalidInputError(
      `Difficulty profile needs ${String(profile.barCount)} distinct values but only ${String(pool.length)} are available.`,
    );
  }

  return random.shuffle(pool).slice(0, profile.barCount);
}

function createPoint(label: string, value: number | undefined): DataPoint {
  if (value === undefined) {
    throw new InvalidInputError(`Missing value for sales channel "${label}".`);
  }

  return { label, value };
}

function buildDescription(points: readonly DataPoint[]): string {
  const summary = points.map((point) => `${point.label}: ${point.value} ${UNIT_LABEL}`).join(', ');
  return `Bar chart of monthly sales in ${UNIT_LABEL} across ${String(points.length)} sales channels. ${summary}.`;
}

/**
 * Generates a random business sales chart for the requested difficulty.
 *
 * Easy charts have three bars, medium charts five, and hard charts eight bars
 * drawn from a narrow value range so the differences are hard to judge.
 *
 * @param random - Seeded generator driving every random choice.
 * @param difficulty - Difficulty profile that fixes bar count and value spread.
 * @returns Chart spec with unique channel labels and distinct values.
 * @throws {InvalidInputError} When the difficulty is unsupported or the profile is unsatisfiable.
 */
export function generateChartData(random: SeededRandom, difficulty: Difficulty): ChartSpec {
  if (!isDifficulty(difficulty)) {
    throw new InvalidInputError(`Unsupported difficulty: ${String(difficulty)}`);
  }

  const profile = DIFFICULTY_PROFILES[difficulty];
  const labels = random.shuffle(SALES_CHANNELS).slice(0, profile.barCount);
  const values = sampleDistinctValues(random, profile);
  const points = labels.map((label, index) => createPoint(label, values[index]));

  return {
    title: CHART_TITLE,
    description: buildDescription(points),
    points,
    unitLabel: UNIT_LABEL,
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
  };
}
