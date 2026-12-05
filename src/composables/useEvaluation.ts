import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';

import type { TaskPackage } from '../engine';
import { formatGradeValue, gradeAnswer, type GradeResult } from '../evaluation/gradeAnswer';
import { ImageConversionError } from '../evaluation/svgToPng';
import { EvaluationRequestError, type ModelEvaluation } from '../services/evaluateApi';
import { evaluateTask, type EvaluateTaskOptions } from '../services/evaluateTask';
import { GeminiDirectError } from '../services/geminiDirect';

/** Message shown when a static host has no server route and no key is saved. */
const UNAVAILABLE_MESSAGE =
  'This deployment has no server. Paste your own Gemini key to run checks.';
import { createRunRecord } from '../storage/runRecord';
import { runRepository, type RunRecord } from '../storage/runRepository';

/** Lifecycle states of one model evaluation. */
export type EvaluationStatus = 'idle' | 'evaluating' | 'graded' | 'error';

/** Reactive state owned by the evaluation flow. */
interface EvaluationState {
  readonly status: Ref<EvaluationStatus>;
  readonly grade: Ref<GradeResult | null>;
  readonly errorMessage: Ref<string | null>;
  readonly announcement: Ref<string>;
  readonly routeUnavailable: Ref<boolean>;
}

/** Collaborators of the single-check flow, injectable for tests. */
export interface EvaluationDependencies {
  /** Rasterises the chart and asks the model. */
  readonly evaluate?: (task: TaskPackage) => Promise<ModelEvaluation>;
  /** Persists the graded run in the shared run history. */
  readonly saveRun?: (record: RunRecord) => Promise<void>;
  /** Supplies the current route options, so a newly saved key is used at once. */
  readonly options?: () => EvaluateTaskOptions;
}

/** Collaborators resolved from their defaults. */
interface ResolvedDependencies {
  readonly evaluate: (task: TaskPackage) => Promise<ModelEvaluation>;
  readonly saveRun: (record: RunRecord) => Promise<void>;
  readonly options?: () => EvaluateTaskOptions;
}

/** State and actions exposed by {@link useEvaluation}. */
export interface EvaluationController extends EvaluationState {
  /** Whether the "Ask the AI model" button may be used right now. */
  readonly canEvaluate: ComputedRef<boolean>;
  /** Sends the current chart and question to the model and grades the answer. */
  readonly evaluate: () => Promise<void>;
  /** Returns to the idle state, e.g. after a new task is generated. */
  readonly reset: () => void;
}

/**
 * Builds the sentence read by the live region after grading.
 *
 * @param grade - Result of the comparison.
 * @returns Announcement text.
 */
function describeGrade(grade: GradeResult): string {
  const verdict = grade.correct ? 'Marked correct.' : 'Marked incorrect.';

  return `Model answered ${formatGradeValue(grade.actual)}. Expected ${grade.expected}. ${verdict}`;
}

/**
 * Turns an unknown thrown value into a message that is safe to display.
 *
 * @param error - Value caught while evaluating.
 * @returns Friendly error text.
 */
function describeEvaluationError(error: unknown): string {
  if (
    error instanceof EvaluationRequestError ||
    error instanceof GeminiDirectError ||
    error instanceof ImageConversionError
  ) {
    return error.message;
  }

  return 'The model answer could not be graded. Try again.';
}

/**
 * Saves a graded run without letting a storage failure hide the grade.
 *
 * @param task - Task that was graded.
 * @param result - Model answer and model name.
 * @param deps - Model and storage collaborators.
 */
async function persistRecord(
  task: TaskPackage,
  result: ModelEvaluation,
  deps: ResolvedDependencies,
): Promise<void> {
  try {
    await deps.saveRun(createRunRecord(task, result));
  } catch {
    // Storage is best effort: an unavailable IndexedDB must not erase a valid
    // grade that is already on screen.
  }
}

/**
 * Reports a failed evaluation through the state.
 *
 * @param state - Refs to update.
 * @param deps - Model collaborators.
 * @param error - Value thrown by the evaluation.
 */
function reportEvaluationError(
  state: EvaluationState,
  deps: ResolvedDependencies,
  error: unknown,
): void {
  let message = describeEvaluationError(error);

  if (error instanceof EvaluationRequestError && error.kind === 'unavailable') {
    state.routeUnavailable.value = true;

    const readOptions = deps.options;
    const apiKey = readOptions === undefined ? '' : (readOptions().apiKey ?? '');

    if (apiKey.trim().length === 0) {
      message = UNAVAILABLE_MESSAGE;
    }
  }

  state.status.value = 'error';
  state.errorMessage.value = message;
  state.announcement.value = message;
}

/**
 * Runs one evaluation, stores its run and reports the outcome through the state.
 *
 * @param state - Refs to update.
 * @param task - Task package to evaluate, or `null` when none exists.
 * @param deps - Model and storage collaborators.
 */
async function runEvaluation(
  state: EvaluationState,
  task: TaskPackage | null,
  deps: ResolvedDependencies,
): Promise<void> {
  if (task === null || state.status.value === 'evaluating') {
    return;
  }

  state.status.value = 'evaluating';
  state.grade.value = null;
  state.errorMessage.value = null;
  state.announcement.value = 'Asking the model to read the chart.';

  try {
    const result = await deps.evaluate(task);
    const grade = gradeAnswer({ expected: task.answer.value, actual: result.modelAnswer });

    state.grade.value = grade;
    state.status.value = 'graded';
    state.announcement.value = describeGrade(grade);

    await persistRecord(task, result, deps);
  } catch (error: unknown) {
    reportEvaluationError(state, deps, error);
  }
}

/**
 * Clears every result so a new task starts from a clean slate.
 *
 * @param state - Refs to reset.
 */
function resetEvaluation(state: EvaluationState): void {
  state.status.value = 'idle';
  state.grade.value = null;
  state.errorMessage.value = null;
  state.announcement.value = '';
}

/**
 * Fills in the default collaborators.
 *
 * @param dependencies - Overrides supplied by the caller.
 * @returns Complete dependency set.
 */
function resolveDependencies(dependencies: EvaluationDependencies): ResolvedDependencies {
  const readOptions = dependencies.options;

  return {
    evaluate:
      dependencies.evaluate ??
      ((task): Promise<ModelEvaluation> => evaluateTask(task, readOptions?.() ?? {})),
    saveRun: dependencies.saveRun ?? ((record): Promise<void> => runRepository.saveRun(record)),
    ...(readOptions === undefined ? {} : { options: readOptions }),
  };
}

/**
 * Creates the model evaluation state for the current task.
 *
 * The flow is fully reactive and headless: the composable owns the request,
 * grading, persistence and error handling, while components only render what it
 * exposes. Generating a new task resets the previous result.
 *
 * @param task - Ref holding the task currently shown on screen.
 * @param dependencies - Optional model and storage overrides.
 * @returns State and actions for the model result card.
 */
export function useEvaluation(
  task: Ref<TaskPackage | null>,
  dependencies: EvaluationDependencies = {},
): EvaluationController {
  const state: EvaluationState = {
    status: ref<EvaluationStatus>('idle'),
    grade: ref<GradeResult | null>(null),
    errorMessage: ref<string | null>(null),
    announcement: ref(''),
    routeUnavailable: ref(false),
  };
  const deps = resolveDependencies(dependencies);

  const reset = (): void => {
    resetEvaluation(state);
  };

  watch(task, reset);

  return {
    ...state,
    canEvaluate: computed(() => task.value !== null && state.status.value !== 'evaluating'),
    evaluate: async (): Promise<void> => {
      await runEvaluation(state, task.value, deps);
    },
    reset,
  };
}
