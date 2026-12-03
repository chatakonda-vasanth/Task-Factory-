import type { Difficulty, QuestionKind } from '../engine';

/** Human-readable label for each difficulty level. */
export const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

/** Human-readable label for each question kind. */
export const QUESTION_KIND_LABELS: Readonly<Record<QuestionKind, string>> = {
  tallest: 'Tallest bar',
  smallest: 'Smallest bar',
  difference: 'Difference',
  sum: 'Total',
};

/** All question kinds, in display order. */
export const QUESTION_KINDS = [
  'tallest',
  'smallest',
  'difference',
  'sum',
] as const satisfies readonly QuestionKind[];
