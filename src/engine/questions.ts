import { InvalidInputError } from './errors';
import type { SeededRandom } from './random';
import {
  isDifficulty,
  type ChartSpec,
  type Difficulty,
  type Question,
  type QuestionKind,
} from './types';

const MINIMUM_BARS = 2;
const DIFFERENCE_BAR_COUNT = 2;

const QUESTION_KINDS_BY_DIFFICULTY: Readonly<Record<Difficulty, readonly QuestionKind[]>> = {
  easy: ['tallest', 'smallest'],
  medium: ['tallest', 'smallest', 'difference'],
  hard: ['tallest', 'smallest', 'difference', 'sum'],
};

function createTallestQuestion(chart: ChartSpec): Question {
  return {
    kind: 'tallest',
    prompt: `How many ${chart.unitLabel} did the best-selling sales channel sell?`,
    bars: chart.points,
    unitLabel: chart.unitLabel,
  };
}

function createSmallestQuestion(chart: ChartSpec): Question {
  return {
    kind: 'smallest',
    prompt: `How many ${chart.unitLabel} did the lowest-selling sales channel sell?`,
    bars: chart.points,
    unitLabel: chart.unitLabel,
  };
}

function createDifferenceQuestion(random: SeededRandom, chart: ChartSpec): Question {
  const [first, second] = random.shuffle(chart.points).slice(0, DIFFERENCE_BAR_COUNT);

  if (first === undefined || second === undefined) {
    throw new InvalidInputError('A difference question needs two bars.');
  }

  return {
    kind: 'difference',
    prompt: `What is the difference in ${chart.unitLabel} sold between ${first.label} and ${second.label}?`,
    bars: [first, second],
    unitLabel: chart.unitLabel,
  };
}

function createSumQuestion(chart: ChartSpec): Question {
  return {
    kind: 'sum',
    prompt: `What is the total number of ${chart.unitLabel} sold across all sales channels?`,
    bars: chart.points,
    unitLabel: chart.unitLabel,
  };
}

function createQuestion(kind: QuestionKind, random: SeededRandom, chart: ChartSpec): Question {
  switch (kind) {
    case 'tallest':
      return createTallestQuestion(chart);
    case 'smallest':
      return createSmallestQuestion(chart);
    case 'difference':
      return createDifferenceQuestion(random, chart);
    case 'sum':
      return createSumQuestion(chart);
  }
}

/**
 * Generates one chart-reading question appropriate for the difficulty.
 *
 * Easy tasks only ask for the tallest or smallest bar, medium tasks add
 * difference questions, and hard tasks can also ask for the total.
 *
 * @param random - Seeded generator used to choose the question kind and bars.
 * @param chart - Chart the question refers to.
 * @param difficulty - Difficulty controlling the available question kinds.
 * @returns Question referencing bars from the supplied chart.
 * @throws {InvalidInputError} When the difficulty is unsupported or the chart has fewer than two bars.
 */
export function generateQuestion(
  random: SeededRandom,
  chart: ChartSpec,
  difficulty: Difficulty,
): Question {
  if (!isDifficulty(difficulty)) {
    throw new InvalidInputError(`Unsupported difficulty: ${String(difficulty)}`);
  }

  if (chart.points.length < MINIMUM_BARS) {
    throw new InvalidInputError(
      `Chart questions need at least ${String(MINIMUM_BARS)} bars, received ${String(chart.points.length)}.`,
    );
  }

  const kinds = QUESTION_KINDS_BY_DIFFICULTY[difficulty];
  return createQuestion(random.pick(kinds), random, chart);
}
