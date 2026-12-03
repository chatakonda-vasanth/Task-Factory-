/**
 * IndexedDB connection handling for the run history.
 *
 * The database is opened lazily and only once; every repository call goes
 * through {@link openDatabase}, so a blocked or missing store surfaces as a
 * single typed error the UI can explain.
 */

/** Name of the local database. */
export const DATABASE_NAME = 'chartsight';
/** Schema version; bump when an object store changes. */
export const DATABASE_VERSION = 1;
/** Object store holding one record per graded run. */
export const RUN_STORE_NAME = 'runs';

/** Raised when the browser cannot provide IndexedDB or refuses to open it. */
export class StorageUnavailableError extends Error {
  /**
   * @param message - Safe explanation shown to the user.
   */
  constructor(message = 'Run history is unavailable because this browser blocks local storage.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

/** Promise of the single open connection, or `null` when none was opened yet. */
let databasePromise: Promise<IDBDatabase> | null = null;

/**
 * Creates the object store on first use.
 *
 * @param database - Database received during the upgrade.
 */
function createSchema(database: IDBDatabase): void {
  if (!database.objectStoreNames.contains(RUN_STORE_NAME)) {
    database.createObjectStore(RUN_STORE_NAME, { keyPath: 'id' });
  }
}

/**
 * Wraps an open request in a promise that rejects with a typed error.
 *
 * @param request - Request returned by `indexedDB.open`.
 * @returns Opened database.
 */
function openFromRequest(request: IDBOpenDBRequest): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    request.onupgradeneeded = (): void => {
      createSchema(request.result);
    };
    request.onsuccess = (): void => {
      resolve(request.result);
    };
    request.onerror = (): void => {
      reject(new StorageUnavailableError());
    };
    request.onblocked = (): void => {
      reject(new StorageUnavailableError('Another tab is holding the run history open.'));
    };
  });
}

/**
 * Opens the run-history database, reusing the existing connection.
 *
 * @returns Open database connection.
 * @throws {StorageUnavailableError} When IndexedDB is missing or blocked.
 */
export function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise !== null) {
    return databasePromise;
  }

  const opened =
    typeof indexedDB === 'undefined'
      ? Promise.reject<IDBDatabase>(new StorageUnavailableError())
      : openFromRequest(indexedDB.open(DATABASE_NAME, DATABASE_VERSION));

  databasePromise = opened.catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });

  return databasePromise;
}

/**
 * Closes the cached connection so the next call reopens the database.
 *
 * Used when the page is torn down and by tests that replace the IndexedDB
 * implementation between cases.
 */
export async function closeDatabase(): Promise<void> {
  const opened = databasePromise;

  databasePromise = null;

  if (opened !== null) {
    await opened.then(
      (database) => {
        database.close();
      },
      () => undefined,
    );
  }
}

/**
 * Converts an IndexedDB request into a promise.
 *
 * @param request - Request to await.
 * @returns The request result.
 */
export function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = (): void => {
      resolve(request.result);
    };
    request.onerror = (): void => {
      reject(new StorageUnavailableError('The run history could not be read.'));
    };
  });
}

/**
 * Waits until a transaction commits.
 *
 * @param transaction - Transaction to await.
 * @returns Resolves once the transaction completes.
 */
export function transactionToPromise(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = (): void => {
      resolve();
    };
    transaction.onerror = (): void => {
      reject(new StorageUnavailableError('The run history could not be updated.'));
    };
    transaction.onabort = (): void => {
      reject(new StorageUnavailableError('The run history could not be updated.'));
    };
  });
}
