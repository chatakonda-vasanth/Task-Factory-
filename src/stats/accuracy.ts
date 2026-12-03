import { DIFFICULTIES } from '../engine';
import { DIFFICULTY_LABELS, QUESTION_KINDS, QUESTION_KIND_LABELS } from '../domain/labels';
import type { RunRecord } from '../storage/runRepository';

/** Overall accuracy across every saved run. */
export interface AccuracySummary {
  /** Number of runs considered. */
  readonly total: number;
  /** Number of runs answered correctly. */
  readonly correct: number;
  /** Share of correct runs between 0 and 1, or `0` when there are none. */
  readonly accuracy: number;
}

/** Accuracy of one slice of the run history. */
export interface AccuracyGroup {
  /** Stable identifier of the slice. */
  readonly key: string;
  /** Human-readable label of the slice. */
  readonly label: string;
  /** Number of runs in the slice. */
  readonly total: number;
  /** Number of correct runs in the slice. */
  readonly correct: number;
  /** Share of correct runs between 0 and 1, or `0` when the slice is empty. */
  readonly accuracy: number;
}

/**
 * Counts runs and correct answers.
 *
 * @param runs - Runs to summarise.
 * @returns Totals and accuracy.
 */
function totals(runs: readonly RunRecord[]): AccuracySummary {
  const correct = runs.filter((run) => run.correct).length;

  return {
    total: runs.length,
    correct,
    accuracy: runs.length === 0 ? 0 : correct / runs.length,
  };
}

/**
 * Summarises the whole history.
 *
 * @param runs - Runs to summarise.
 * @returns Totals and overall accuracy.
 */
export function summarizeRuns(runs: readonly RunRecord[]): AccuracySummary {
  return totals(runs);
}

/**
 * Builds one accuracy group per key.
 *
 * @param runs - Runs to group.
 * @param keys - Group keys in display order.
 * @param select - Picks the group key of a run.
 * @param labels - Display label per key.
 * @returns Accuracy for every key, including empty groups.
 */
function groupAccuracy<Key extends string>(
  runs: readonly RunRecord[],
  keys: readonly Key[],
  select: (run: RunRecord) => Key,
  labels: Readonly<Record<Key, string>>,
): AccuracyGroup[] {
  return keys.map((key) => ({
    key,
    label: labels[key],
    ...totals(runs.filter((run) => select(run) === key)),
  }));
}

/**
 * Computes accuracy per difficulty level.
 *
 * @param runs - Runs to group.
 * @returns One group per difficulty, in easiest-first order.
 */
export function accuracyByDifficulty(runs: readonly RunRecord[]): AccuracyGroup[] {
  return groupAccuracy(runs, DIFFICULTIES, (run) => run.difficulty, DIFFICULTY_LABELS);
}

/**
 * Computes accuracy per question kind.
 *
 * @param runs - Runs to group.
 * @returns One group per question kind.
 */
export function accuracyByQuestionKind(runs: readonly RunRecord[]): AccuracyGroup[] {
  return groupAccuracy(runs, QUESTION_KINDS, (run) => run.questionKind, QUESTION_KIND_LABELS);
}

/**
 * Formats a 0–1 accuracy as a whole percentage.
 *
 * @param accuracy - Share between 0 and 1.
 * @returns Percentage string, e.g. `67%`.
 */
export function formatAccuracy(accuracy: number): string {
  return `${Math.round(accuracy * 100)}%`;
}
