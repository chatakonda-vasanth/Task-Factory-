import { computeAnswer } from './answers';
import { generateChartData } from './chartData';
import { InvalidInputError } from './errors';
import { generateQuestion } from './questions';
import { createSeededRandom } from './random';
import { renderChartSvg } from './renderSvg';
import {
  isDifficulty,
  type CreateTaskOptions,
  type Difficulty,
  type QuestionKind,
  type TaskPackage,
} from './types';

function buildTaskId(difficulty: Difficulty, seed: number, kind: QuestionKind): string {
  return `chartsight-${difficulty}-${seed}-${kind}`;
}

/**
 * Generates one complete chart-reading evaluation task.
 *
 * The package is deterministic: the same difficulty and seed always produce
 * the same chart data, image, question, answer and identifier.
 *
 * @param options - Difficulty profile and seed of the task.
 * @returns Task package with SVG image, question and reference answer.
 * @throws {InvalidInputError} When the difficulty is unsupported or the seed is invalid.
 */
export function createTaskPackage(options: CreateTaskOptions): TaskPackage {
  if (!isDifficulty(options.difficulty)) {
    throw new InvalidInputError(`Unsupported difficulty: ${String(options.difficulty)}`);
  }

  const random = createSeededRandom(options.seed);
  const chart = generateChartData(random, options.difficulty);
  const question = generateQuestion(random, chart, options.difficulty);

  return {
    id: buildTaskId(options.difficulty, options.seed, question.kind),
    seed: options.seed,
    difficulty: options.difficulty,
    chart,
    image: renderChartSvg(chart),
    question,
    answer: computeAnswer(question),
  };
}
