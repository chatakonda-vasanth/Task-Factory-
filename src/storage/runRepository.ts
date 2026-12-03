import type { Difficulty, QuestionKind } from '../engine';
import { openDatabase, requestToPromise, RUN_STORE_NAME, transactionToPromise } from './db';

/** One graded model run persisted in the local database. */
export interface RunRecord {
  /** Unique identifier of the run. */
  readonly id: string;
  /** Creation timestamp as an ISO 8601 string. */
  readonly createdAt: string;
  /** Seed of the task that was evaluated. */
  readonly seed: number;
  /** Difficulty profile of the task. */
  readonly difficulty: Difficulty;
  /** Kind of question asked about the chart. */
  readonly questionKind: QuestionKind;
  /** Verified answer produced by the engine. */
  readonly expectedAnswer: number;
  /** Numeric model answer, or `null` when the model did not answer. */
  readonly modelAnswer: number | null;
  /** Whether the model answer matched the verified answer. */
  readonly correct: boolean;
  /** Model that produced the answer. */
  readonly model: string;
}

/** Persistence operations used by the batch flow and the dashboard. */
export interface RunRepository {
  /** Inserts or replaces one run. */
  readonly saveRun: (record: RunRecord) => Promise<void>;
  /** Returns every run, newest first. */
  readonly listRuns: () => Promise<RunRecord[]>;
  /** Removes one run by identifier. */
  readonly deleteRun: (id: string) => Promise<void>;
  /** Removes every run. */
  readonly clearRuns: () => Promise<void>;
}

/** Fallback identifier used when a batch stores several runs quickly. */
let sequence = 0;

/**
 * Creates an identifier for a new run.
 *
 * @returns Identifier that is unique within the session.
 */
export function createRunId(): string {
  sequence += 1;

  return `run-${Date.now().toString(36)}-${sequence.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/**
 * Opens the reading or writing transaction for one operation.
 *
 * @param mode - Transaction mode.
 * @returns The transaction and its object store.
 */
async function openStore(
  mode: IDBTransactionMode,
): Promise<{ readonly transaction: IDBTransaction; readonly store: IDBObjectStore }> {
  const database = await openDatabase();
  const transaction = database.transaction(RUN_STORE_NAME, mode);

  return { transaction, store: transaction.objectStore(RUN_STORE_NAME) };
}

/**
 * Saves one run.
 *
 * @param record - Run to persist.
 */
async function saveRun(record: RunRecord): Promise<void> {
  const { store, transaction } = await openStore('readwrite');

  store.put(record);
  await transactionToPromise(transaction);
}

/**
 * Lists every stored run, newest first.
 *
 * @returns Runs ordered by creation time, descending.
 */
async function listRuns(): Promise<RunRecord[]> {
  const { store } = await openStore('readonly');
  const records = await requestToPromise(store.getAll() as IDBRequest<RunRecord[]>);

  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/**
 * Deletes one run.
 *
 * @param id - Identifier of the run to remove.
 */
async function deleteRun(id: string): Promise<void> {
  const { store, transaction } = await openStore('readwrite');

  store.delete(id);
  await transactionToPromise(transaction);
}

/** Deletes every run. */
async function clearRuns(): Promise<void> {
  const { store, transaction } = await openStore('readwrite');

  store.clear();
  await transactionToPromise(transaction);
}

/** Repository backed by the browser's IndexedDB storage. */
export const runRepository: RunRepository = { saveRun, listRuns, deleteRun, clearRuns };
