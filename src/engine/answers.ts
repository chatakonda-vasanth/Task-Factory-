import { InvalidQuestionError } from './errors';
import type { Answer, DataPoint, Question } from './types';

const DIFFERENCE_BAR_COUNT = 2;

type ExtremeMode = 'maximum' | 'minimum';

function formatValue(value: number, unitLabel: string): string {
  return `${value} ${unitLabel}`;
}

function isMoreExtreme(candidate: number, current: number, mode: ExtremeMode): boolean {
  return mode === 'maximum' ? candidate > current : candidate < current;
}

function findExtremePoint(points: readonly DataPoint[], mode: ExtremeMode): DataPoint {
  const [first, ...rest] = points;

  if (first === undefined) {
    throw new InvalidQuestionError('Question must reference at least one bar.');
  }

  return rest.reduce(
    (best, point) => (isMoreExtreme(point.value, best.value, mode) ? point : best),
    first,
  );
}

function buildExtremeAnswer(question: Question, mode: ExtremeMode): Answer {
  const extreme = findExtremePoint(question.bars, mode);
  const level = mode === 'maximum' ? 'highest' : 'lowest';

  return {
    value: extreme.value,
    unitLabel: question.unitLabel,
    text: `${extreme.label} (${formatValue(extreme.value, question.unitLabel)})`,
    reasoning: `${extreme.label} has the ${level} value among the ${String(question.bars.length)} bars: ${formatValue(extreme.value, question.unitLabel)}.`,
  };
}

function buildDifferenceAnswer(question: Question): Answer {
  const first = question.bars.at(0);
  const second = question.bars.at(1);

  if (first === undefined || second === undefined) {
    throw new InvalidQuestionError('A difference question requires exactly two bars.');
  }

  const value = Math.abs(first.value - second.value);

  return {
    value,
    unitLabel: question.unitLabel,
    text: formatValue(value, question.unitLabel),
    reasoning: `${formatValue(first.value, question.unitLabel)} (${first.label}) and ${formatValue(second.value, question.unitLabel)} (${second.label}) differ by ${formatValue(value, question.unitLabel)}.`,
  };
}

function buildSumAnswer(question: Question): Answer {
  const value = question.bars.reduce((total, point) => total + point.value, 0);
  const addends = question.bars.map((point) => point.value).join(' + ');

  return {
    value,
    unitLabel: question.unitLabel,
    text: formatValue(value, question.unitLabel),
    reasoning: `${addends} = ${formatValue(value, question.unitLabel)}.`,
  };
}

function assertValidBars(question: Question): void {
  if (question.bars.length === 0) {
    throw new InvalidQuestionError('Question must reference at least one bar.');
  }

  if (question.kind === 'difference' && question.bars.length !== DIFFERENCE_BAR_COUNT) {
    throw new InvalidQuestionError('A difference question requires exactly two bars.');
  }

  for (const bar of question.bars) {
    if (!Number.isFinite(bar.value) || bar.value < 0) {
      throw new InvalidQuestionError(`Bar "${bar.label}" has an invalid value.`);
    }
  }
}

/**
 * Computes the reference answer for a question from its bar data.
 *
 * The chart image is never inspected: every answer is derived from the same
 * structured data the image was rendered from.
 *
 * @param question - Question carrying the bars it refers to.
 * @returns Reference answer with the numeric value and a short explanation.
 * @throws {InvalidQuestionError} When the question has no bars, malformed values or the wrong bar count.
 */
export function computeAnswer(question: Question): Answer {
  assertValidBars(question);

  if (question.unitLabel.trim().length === 0) {
    throw new InvalidQuestionError('Question unit label must not be empty.');
  }

  switch (question.kind) {
    case 'tallest':
      return buildExtremeAnswer(question, 'maximum');
    case 'smallest':
      return buildExtremeAnswer(question, 'minimum');
    case 'difference':
      return buildDifferenceAnswer(question);
    case 'sum':
      return buildSumAnswer(question);
  }
}
