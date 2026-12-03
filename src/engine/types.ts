/**
 * Difficulty level of a generated chart-reading task.
 *
 * - `easy` – three bars with clearly separated values.
 * - `medium` – five bars.
 * - `hard` – eight bars whose values sit close together.
 */
export type Difficulty = 'easy' | 'medium' | 'hard';

/** A single category/value pair that becomes one bar in the rendered chart. */
export interface DataPoint {
  /** Category label rendered under the bar, e.g. a sales channel name. */
  readonly label: string;
  /** Non-negative bar value in chart units. */
  readonly value: number;
}

/** Full description of one business sales chart. */
export interface ChartSpec {
  /** Short chart title, also used as the SVG accessible name. */
  readonly title: string;
  /** Longer accessible description of the chart contents. */
  readonly description: string;
  /** Bars plotted from left to right. */
  readonly points: readonly DataPoint[];
  /** Unit shown on the value axis, e.g. `units`. */
  readonly unitLabel: string;
  /** SVG width in user units. */
  readonly width: number;
  /** SVG height in user units. */
  readonly height: number;
}

/** The kinds of questions the factory can generate. */
export type QuestionKind = 'tallest' | 'smallest' | 'difference' | 'sum';

/** A chart-reading question that is answerable from chart data alone. */
export interface Question {
  /** Which computation answers this question. */
  readonly kind: QuestionKind;
  /** Natural-language prompt shown to the evaluated model. */
  readonly prompt: string;
  /** Bars the question refers to: all bars, or the two compared bars. */
  readonly bars: readonly DataPoint[];
  /** Unit of the expected numeric answer. */
  readonly unitLabel: string;
}

/** Reference answer for a {@link Question}, derived from chart data. */
export interface Answer {
  /** Expected numeric answer. */
  readonly value: number;
  /** Unit of {@link Answer.value}. */
  readonly unitLabel: string;
  /** Human-readable rendering of the answer. */
  readonly text: string;
  /** Short explanation of how the answer was derived. */
  readonly reasoning: string;
}

/** One complete evaluation sample produced by the task factory. */
export interface TaskPackage {
  /** Deterministic identifier derived from seed, difficulty and question kind. */
  readonly id: string;
  /** Seed that reproduces this package exactly. */
  readonly seed: number;
  /** Difficulty profile used to generate the chart. */
  readonly difficulty: Difficulty;
  /** Structured chart data behind the image. */
  readonly chart: ChartSpec;
  /** Self-contained SVG markup of the chart. */
  readonly image: string;
  /** Question asked about the image. */
  readonly question: Question;
  /** Reference answer used for scoring. */
  readonly answer: Answer;
}

/** Input accepted by `createTaskPackage`. */
export interface CreateTaskOptions {
  /** Difficulty profile of the generated task. */
  readonly difficulty: Difficulty;
  /** Seed controlling every random decision. */
  readonly seed: number;
}

/** All supported difficulty levels, easiest first. */
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const satisfies readonly Difficulty[];

/**
 * Narrows an arbitrary string to {@link Difficulty}.
 *
 * @param value - Value to test.
 * @returns `true` when the value is a supported difficulty level.
 */
export function isDifficulty(value: string): value is Difficulty {
  return DIFFICULTIES.some((difficulty) => difficulty === value);
}
