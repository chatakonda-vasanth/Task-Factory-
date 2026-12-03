import { computed, ref, type ComputedRef, type Ref } from 'vue';

import {
  ChartSightError,
  createTaskPackage,
  isDifficulty,
  type Difficulty,
  type TaskPackage,
} from '../engine';
import { DIFFICULTY_LABELS } from '../domain/labels';

export { DIFFICULTY_LABELS };

/** Seed used before the user edits the field. */
const DEFAULT_SEED = '2024';
/** Difficulty used on first load. */
const DEFAULT_DIFFICULTY: Difficulty = 'easy';
/** A whole number written with an optional minus sign and digits only. */
const INTEGER_PATTERN = /^-?\d+$/;
const MIN_SEED = Number.MIN_SAFE_INTEGER;
const MAX_SEED = Number.MAX_SAFE_INTEGER;

/** Reactive state owned by the task factory screen. */
interface FactoryState {
  readonly difficulty: Ref<Difficulty>;
  readonly seedInput: Ref<string>;
  readonly task: Ref<TaskPackage | null>;
  readonly isGenerating: Ref<boolean>;
  readonly errorMessage: Ref<string | null>;
  readonly isAnswerRevealed: Ref<boolean>;
  readonly announcement: Ref<string>;
  readonly dataset: Ref<TaskPackage[]>;
}

/** Reactive state and actions exposed by {@link useTaskFactory}. */
export interface TaskFactoryController extends FactoryState {
  /** Validation message for the seed field, or `null` when it is valid. */
  readonly seedError: ComputedRef<string | null>;
  /** Numeric seed to start a batch from; falls back when the field is invalid. */
  readonly startSeed: ComputedRef<number>;
  /** Applies a difficulty chosen in the control panel. */
  readonly setDifficulty: (value: string) => void;
  /** Applies seed text typed in the control panel. */
  readonly setSeedInput: (value: string) => void;
  /** Generates a task from the current difficulty and seed. */
  readonly generateTask: () => void;
  /** Shows or hides the reference answer. */
  readonly revealAnswer: () => void;
}

/**
 * Describes why the seed field cannot be used.
 *
 * @param value - Raw seed text.
 * @returns A friendly validation message, or `null` when the seed is usable.
 */
function validateSeed(value: string): string | null {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return 'Enter a whole number to use as a seed.';
  }

  if (!INTEGER_PATTERN.test(trimmed)) {
    return 'Seed must be a whole number, for example 2024.';
  }

  if (!Number.isSafeInteger(Number(trimmed))) {
    return `Seed must be between ${String(MIN_SEED)} and ${String(MAX_SEED)}.`;
  }

  return null;
}

/**
 * Turns an unknown thrown value into a message that is safe to display.
 *
 * @param error - Value caught from the engine.
 * @returns Friendly error text.
 */
function describeError(error: unknown): string {
  if (error instanceof ChartSightError) {
    return `The task factory rejected these settings: ${error.message}`;
  }

  return 'Something unexpected went wrong while generating the task. Try another seed.';
}

/**
 * Creates the empty state of the screen.
 *
 * @param initialDifficulty - Difficulty selected on first render.
 * @returns Fresh refs for the controller.
 */
function createFactoryState(initialDifficulty: Difficulty): FactoryState {
  return {
    difficulty: ref<Difficulty>(initialDifficulty),
    seedInput: ref(DEFAULT_SEED),
    task: ref<TaskPackage | null>(null),
    isGenerating: ref(false),
    errorMessage: ref<string | null>(null),
    isAnswerRevealed: ref(false),
    announcement: ref(''),
    dataset: ref<TaskPackage[]>([]),
  };
}

/**
 * Adds a generated task to the session dataset, ignoring duplicates.
 *
 * @param state - Refs to update.
 * @param task - Freshly generated task.
 */
function rememberTask(state: FactoryState, task: TaskPackage): void {
  if (state.dataset.value.some((entry) => entry.id === task.id)) {
    return;
  }

  state.dataset.value = [...state.dataset.value, task];
}

/**
 * Runs one generation attempt and reports the outcome through the state.
 *
 * @param state - Refs to update.
 * @param seedError - Validation message when the seed cannot be used.
 */
function runGeneration(state: FactoryState, seedError: string | null): void {
  if (seedError !== null) {
    state.announcement.value = `Task not generated. ${seedError}`;
    return;
  }

  state.isGenerating.value = true;
  state.isAnswerRevealed.value = false;

  try {
    const generated = createTaskPackage({
      difficulty: state.difficulty.value,
      seed: Number(state.seedInput.value.trim()),
    });

    state.task.value = generated;
    state.errorMessage.value = null;
    rememberTask(state, generated);
    state.announcement.value = `Task ${generated.id} generated. ${generated.question.prompt}`;
  } catch (error: unknown) {
    const message = describeError(error);

    state.task.value = null;
    state.errorMessage.value = message;
    state.announcement.value = message;
  } finally {
    state.isGenerating.value = false;
  }
}

/**
 * Creates the reactive state behind the ChartSight task factory screen.
 *
 * Components stay presentational: every decision about seeds, engine calls and
 * error handling lives here.
 *
 * @param initialDifficulty - Difficulty selected on first render.
 * @returns State and actions for the app shell.
 */
export function useTaskFactory(
  initialDifficulty: Difficulty = DEFAULT_DIFFICULTY,
): TaskFactoryController {
  const state = createFactoryState(initialDifficulty);
  const seedError = computed(() => validateSeed(state.seedInput.value));
  const startSeed = computed(() =>
    seedError.value === null ? Number(state.seedInput.value.trim()) : Number(DEFAULT_SEED),
  );

  return {
    ...state,
    seedError,
    startSeed,
    setDifficulty(value: string): void {
      if (isDifficulty(value)) {
        state.difficulty.value = value;
      }
    },
    setSeedInput(value: string): void {
      state.seedInput.value = value;
    },
    generateTask(): void {
      runGeneration(state, seedError.value);
    },
    revealAnswer(): void {
      state.isAnswerRevealed.value = !state.isAnswerRevealed.value;
    },
  };
}
