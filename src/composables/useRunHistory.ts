import { ref, type Ref } from 'vue';

import { StorageUnavailableError } from '../storage/db';
import { runRepository, type RunRecord, type RunRepository } from '../storage/runRepository';

/** Reactive run history shared by the batch flow and the dashboard. */
export interface RunHistoryController {
  /** Saved runs, newest first. */
  readonly runs: Ref<RunRecord[]>;
  /** Whether a storage operation is in flight. */
  readonly isLoading: Ref<boolean>;
  /** Friendly storage error, or `null` when storage works. */
  readonly errorMessage: Ref<string | null>;
  /** Reloads the history from the database. */
  readonly refresh: () => Promise<void>;
  /** Saves one run and refreshes the list. */
  readonly record: (run: RunRecord) => Promise<void>;
  /** Deletes one run and refreshes the list. */
  readonly remove: (id: string) => Promise<void>;
  /** Deletes every run and refreshes the list. */
  readonly clearAll: () => Promise<void>;
}

/** Refs the storage actions operate on. */
interface HistoryState {
  readonly runs: Ref<RunRecord[]>;
  readonly isLoading: Ref<boolean>;
  readonly errorMessage: Ref<string | null>;
}

/**
 * Turns a storage failure into a message that is safe to display.
 *
 * @param error - Value caught from the repository.
 * @returns Friendly error text.
 */
function describeStorageError(error: unknown): string {
  if (error instanceof StorageUnavailableError) {
    return error.message;
  }

  return 'The run history could not be loaded. Check that this browser allows local storage.';
}

/**
 * Runs one storage operation with shared loading and error handling.
 *
 * @param state - Refs to update.
 * @param action - Operation to execute.
 */
async function runAction(state: HistoryState, action: () => Promise<void>): Promise<void> {
  state.isLoading.value = true;

  try {
    await action();
    state.errorMessage.value = null;
  } catch (error: unknown) {
    state.errorMessage.value = describeStorageError(error);
  } finally {
    state.isLoading.value = false;
  }
}

/**
 * Reloads every run.
 *
 * @param state - Refs to update.
 * @param repository - Storage implementation.
 */
async function loadRuns(state: HistoryState, repository: RunRepository): Promise<void> {
  await runAction(state, async () => {
    state.runs.value = await repository.listRuns();
  });
}

/**
 * Saves one run, then reloads the list.
 *
 * @param state - Refs to update.
 * @param repository - Storage implementation.
 * @param run - Run to persist.
 */
async function saveAndReload(
  state: HistoryState,
  repository: RunRepository,
  run: RunRecord,
): Promise<void> {
  await runAction(state, async () => {
    await repository.saveRun(run);
    state.runs.value = await repository.listRuns();
  });
}

/**
 * Deletes one run, then reloads the list.
 *
 * @param state - Refs to update.
 * @param repository - Storage implementation.
 * @param id - Identifier of the run to remove.
 */
async function deleteAndReload(
  state: HistoryState,
  repository: RunRepository,
  id: string,
): Promise<void> {
  await runAction(state, async () => {
    await repository.deleteRun(id);
    state.runs.value = await repository.listRuns();
  });
}

/**
 * Deletes every run.
 *
 * @param state - Refs to update.
 * @param repository - Storage implementation.
 */
async function clearEveryRun(state: HistoryState, repository: RunRepository): Promise<void> {
  await runAction(state, async () => {
    await repository.clearRuns();
    state.runs.value = [];
  });
}

/**
 * Creates the run history state used by the batch flow and the dashboard.
 *
 * Every repository call is wrapped so an unavailable or blocked IndexedDB
 * shows a friendly message instead of breaking the page. The initial load runs
 * once when the composable is created.
 *
 * @param repository - Storage implementation, injectable for tests.
 * @returns Runs, loading flags and mutation actions.
 */
export function useRunHistory(repository: RunRepository = runRepository): RunHistoryController {
  const state: HistoryState = {
    runs: ref<RunRecord[]>([]),
    isLoading: ref(false),
    errorMessage: ref<string | null>(null),
  };

  void loadRuns(state, repository);

  return {
    runs: state.runs,
    isLoading: state.isLoading,
    errorMessage: state.errorMessage,
    refresh: async (): Promise<void> => {
      await loadRuns(state, repository);
    },
    record: async (run: RunRecord): Promise<void> => {
      await saveAndReload(state, repository, run);
    },
    remove: async (id: string): Promise<void> => {
      await deleteAndReload(state, repository, id);
    },
    clearAll: async (): Promise<void> => {
      await clearEveryRun(state, repository);
    },
  };
}
