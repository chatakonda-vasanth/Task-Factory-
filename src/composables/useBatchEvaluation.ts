import { computed, ref, type ComputedRef, type Ref } from 'vue';

import { createTaskPackage, DIFFICULTIES, type Difficulty, type TaskPackage } from '../engine';
import { EvaluationRequestError, type ModelEvaluation } from '../services/evaluateApi';
import { evaluateTask, type EvaluateTaskOptions } from '../services/evaluateTask';
import { createRunRecord } from '../storage/runRecord';
import { runRepository, type RunRecord } from '../storage/runRepository';

/** Batch sizes offered in the panel. */
export const BATCH_SIZES = [5, 10, 20] as const;
/** Pause between two model requests, in milliseconds. */
export const BATCH_GAP_MS = 7_000;

/** Message shown when a static host has no server route and no key is saved. */
const UNAVAILABLE_MESSAGE =
  'This deployment has no server. Paste your own Gemini key to run checks.';

/** Lifecycle states of a batch. */
export type BatchStatus = 'idle' | 'running' | 'completed' | 'cancelled';

/** Difficulty selection of a batch: one level or all of them. */
export type BatchDifficulty = Difficulty | 'all';

/** Settings chosen in the batch panel. */
export interface BatchOptions {
  /** Number of tasks to evaluate. */
  readonly count: number;
  /** Difficulty level, or `all` to rotate through every level. */
  readonly difficulty: BatchDifficulty;
  /** Seed of the first task; later tasks use consecutive seeds. */
  readonly startSeed: number;
}

/** Collaborators of the batch flow, injectable for tests. */
export interface BatchDependencies {
  /** Evaluates one task with the model. */
  readonly evaluate?: (task: TaskPackage) => Promise<ModelEvaluation>;
  /** Persists one graded run. */
  readonly saveRun?: (record: RunRecord) => Promise<void>;
  /** Pause between two model requests, in milliseconds. */
  readonly gapMs?: number;
  /** Supplies the current route options, so a newly saved key is used at once. */
  readonly options?: () => EvaluateTaskOptions;
}

/** Reactive state of a running batch. */
interface BatchState {
  readonly status: Ref<BatchStatus>;
  readonly total: Ref<number>;
  readonly completed: Ref<number>;
  readonly failed: Ref<number>;
  readonly announcement: Ref<string>;
  readonly cancelRequested: Ref<boolean>;
}

/** State and actions exposed by {@link useBatchEvaluation}. */
export interface BatchController {
  /** Current lifecycle state. */
  readonly status: Ref<BatchStatus>;
  /** Number of tasks in the batch. */
  readonly total: Ref<number>;
  /** Number of tasks already attempted, including failures. */
  readonly completed: Ref<number>;
  /** Number of tasks whose model call or storage write failed. */
  readonly failed: Ref<number>;
  /** Sentence for the live region. */
  readonly announcement: Ref<string>;
  /** Whether a batch is currently running. */
  readonly isRunning: ComputedRef<boolean>;
  /** Starts a batch; ignored while another one runs. */
  readonly start: (options: BatchOptions) => Promise<void>;
  /** Stops the batch after the current task. */
  readonly cancel: () => void;
}

/** Collaborators resolved from their defaults. */
interface ResolvedDependencies {
  readonly evaluate: (task: TaskPackage) => Promise<ModelEvaluation>;
  readonly saveRun: (record: RunRecord) => Promise<void>;
  readonly gapMs: number;
}

/** Cancellable pause between two requests. */
interface Sleeper {
  /** Resolves after `ms`, or as soon as {@link Sleeper.release} is called. */
  readonly wait: (ms: number) => Promise<void>;
  /** Ends a pending wait immediately. */
  readonly release: () => void;
}

/**
 * Creates a pause that a cancel action can cut short.
 *
 * @returns Sleep helper bound to its own timer.
 */
function createSleeper(): Sleeper {
  let release: (() => void) | null = null;

  return {
    wait(ms: number): Promise<void> {
      return new Promise((resolve) => {
        const timer = setTimeout((): void => {
          release = null;
          resolve();
        }, ms);

        release = (): void => {
          clearTimeout(timer);
          release = null;
          resolve();
        };
      });
    },
    release(): void {
      release?.();
    },
  };
}

/**
 * Picks the difficulty of one task in the batch.
 *
 * @param selection - Difficulty chosen in the panel.
 * @param index - Zero-based task index.
 * @returns Difficulty for this task.
 */
function difficultyFor(selection: BatchDifficulty, index: number): Difficulty {
  if (selection !== 'all') {
    return selection;
  }

  return DIFFICULTIES[index % DIFFICULTIES.length] ?? 'easy';
}

/**
 * Generates, evaluates and stores one task.
 *
 * @param seed - Seed of the task.
 * @param difficulty - Difficulty of the task.
 * @param deps - Model and storage collaborators.
 */
async function evaluateSeed(
  seed: number,
  difficulty: Difficulty,
  deps: ResolvedDependencies,
): Promise<void> {
  const task = createTaskPackage({ difficulty, seed });
  const result = await deps.evaluate(task);

  await deps.saveRun(createRunRecord(task, result));
}

/**
 * Evaluates every task of the batch, one at a time, until done or cancelled.
 *
 * A single failure is counted and skipped so the rest of the batch still runs.
 *
 * @param state - Refs to update.
 * @param options - Batch settings.
 * @param deps - Model and storage collaborators.
 * @param sleeper - Pause used between requests.
 */
async function evaluateOne(
  state: BatchState,
  index: number,
  options: BatchOptions,
  deps: ResolvedDependencies,
): Promise<boolean> {
  let stopped = false;

  try {
    await evaluateSeed(options.startSeed + index, difficultyFor(options.difficulty, index), deps);
  } catch (error: unknown) {
    state.failed.value += 1;
    stopped = error instanceof EvaluationRequestError && error.kind === 'unavailable';
  }

  state.completed.value = index + 1;
  state.announcement.value = `Evaluated ${state.completed.value} of ${state.total.value} tasks.`;

  if (stopped) {
    state.announcement.value = UNAVAILABLE_MESSAGE;
  }

  return stopped;
}

async function runBatch(
  state: BatchState,
  options: BatchOptions,
  deps: ResolvedDependencies,
  sleeper: Sleeper,
): Promise<boolean> {
  for (let index = 0; index < options.count; index += 1) {
    if (index > 0) {
      await sleeper.wait(deps.gapMs);
    }

    if (state.cancelRequested.value) {
      return false;
    }

    const stopped = await evaluateOne(state, index, options, deps);

    if (stopped) {
      return true;
    }
  }

  return false;
}

/**
 * Reads whether the user asked to cancel the batch.
 *
 * @param state - Batch state.
 * @returns `true` when a cancel was requested.
 */
function readCancelled(state: BatchState): boolean {
  return state.cancelRequested.value;
}

/**
 * Runs a batch from start to finish and publishes its outcome.
 *
 * @param state - Refs to update.
 * @param options - Batch settings.
 * @param deps - Model and storage collaborators.
 * @param sleeper - Pause used between requests.
 */
async function startBatch(
  state: BatchState,
  options: BatchOptions,
  deps: ResolvedDependencies,
  sleeper: Sleeper,
): Promise<void> {
  if (state.status.value === 'running') {
    return;
  }

  state.status.value = 'running';
  state.total.value = options.count;
  state.completed.value = 0;
  state.failed.value = 0;
  state.cancelRequested.value = false;
  state.announcement.value = `Batch started: 0 of ${options.count} tasks.`;

  const stoppedEarly = await runBatch(state, options, deps, sleeper);

  const cancelled = readCancelled(state);

  if (stoppedEarly) {
    state.status.value = 'completed';
    state.announcement.value = UNAVAILABLE_MESSAGE;

    return;
  }

  state.status.value = cancelled ? 'cancelled' : 'completed';
  state.announcement.value = cancelled
    ? `Batch cancelled after ${state.completed.value} of ${state.total.value} tasks.`
    : `Batch finished: ${state.completed.value} of ${state.total.value} evaluated, ${state.failed.value} failed.`;
}

/**
 * Fills in the default collaborators.
 *
 * @param dependencies - Overrides supplied by the caller.
 * @returns Complete dependency set.
 */
function resolveDependencies(dependencies: BatchDependencies): ResolvedDependencies {
  const readOptions = dependencies.options;

  return {
    evaluate:
      dependencies.evaluate ??
      ((task): Promise<ModelEvaluation> => evaluateTask(task, readOptions?.() ?? {})),
    saveRun: dependencies.saveRun ?? ((record): Promise<void> => runRepository.saveRun(record)),
    gapMs: dependencies.gapMs ?? BATCH_GAP_MS,
  };
}

/**
 * Creates the sequential batch evaluation flow.
 *
 * Tasks are generated from consecutive seeds, sent one at a time with a pause
 * between requests to respect the API rate limit, and stored as soon as each
 * result arrives.
 *
 * @param dependencies - Optional model, storage and timing overrides.
 * @returns Batch state and actions for the batch panel.
 */
export function useBatchEvaluation(dependencies: BatchDependencies = {}): BatchController {
  const state: BatchState = {
    status: ref<BatchStatus>('idle'),
    total: ref(0),
    completed: ref(0),
    failed: ref(0),
    announcement: ref(''),
    cancelRequested: ref(false),
  };
  const sleeper = createSleeper();
  const deps = resolveDependencies(dependencies);

  return {
    status: state.status,
    total: state.total,
    completed: state.completed,
    failed: state.failed,
    announcement: state.announcement,
    isRunning: computed(() => state.status.value === 'running'),
    start: async (options: BatchOptions): Promise<void> => {
      await startBatch(state, options, deps, sleeper);
    },
    cancel: (): void => {
      state.cancelRequested.value = true;
      sleeper.release();
    },
  };
}
