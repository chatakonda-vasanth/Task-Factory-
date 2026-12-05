import type { BatchStatus } from '../composables/useBatchEvaluation';

/** Colour family used for one batch outcome. */
export type BatchOutcomeTone = 'neutral' | 'success' | 'warning' | 'error';

/** Presentation of the batch progress bar and its badge. */
export interface BatchOutcome {
  /** Token-backed colour family. */
  readonly tone: BatchOutcomeTone;
  /** Short label that carries the same meaning as the colour. */
  readonly label: string;
  /** Decorative glyph, always paired with the label. */
  readonly icon: string;
}

/** Counts the outcome depends on. */
export interface BatchOutcomeInput {
  /** Lifecycle state of the batch. */
  readonly status: BatchStatus;
  /** Tasks attempted so far. */
  readonly completed: number;
  /** Tasks that failed. */
  readonly failed: number;
}

const NEUTRAL_OUTCOMES: Readonly<Record<'idle' | 'running' | 'cancelled', BatchOutcome>> = {
  idle: { tone: 'neutral', label: 'Not started', icon: '○' },
  running: { tone: 'neutral', label: 'Running', icon: '⏳' },
  cancelled: { tone: 'neutral', label: 'Cancelled', icon: '○' },
};

/**
 * Derives the progress colour and label of a batch.
 *
 * Green is used only when the batch finished with at least one success and no
 * failure, amber when some tasks failed, red when every attempted task failed.
 * The label always states the outcome, so colour is never the only signal.
 *
 * @param input - Lifecycle state and counters of the batch.
 * @returns Tone, label and decorative icon.
 */
export function batchOutcome(input: BatchOutcomeInput): BatchOutcome {
  if (input.status !== 'completed') {
    return NEUTRAL_OUTCOMES[input.status];
  }

  if (input.completed === 0) {
    return NEUTRAL_OUTCOMES.idle;
  }

  if (input.failed === input.completed) {
    return { tone: 'error', label: 'All failed', icon: '✗' };
  }

  if (input.failed > 0) {
    return { tone: 'warning', label: 'Completed with failures', icon: '⚠' };
  }

  return { tone: 'success', label: 'Completed', icon: '✓' };
}

/**
 * Builds the text line that describes progress in words.
 *
 * @param completed - Tasks attempted so far.
 * @param total - Tasks in the batch.
 * @param failed - Tasks that failed.
 * @returns Sentence shared by the progress element and its description.
 */
export function formatBatchProgress(completed: number, total: number, failed: number): string {
  return `${completed} of ${total} tasks evaluated, ${failed} failed`;
}
