import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { useRunHistory } from '../../src/composables/useRunHistory';
import { StorageUnavailableError } from '../../src/storage/db';
import type { RunRecord, RunRepository } from '../../src/storage/runRepository';
import { makeRun } from '../helpers/runs';

/**
 * Builds an in-memory repository.
 *
 * @param initial - Runs already stored.
 * @returns Repository and the array backing it.
 */
function createRepository(initial: RunRecord[] = []): {
  readonly repository: RunRepository;
  readonly stored: RunRecord[];
} {
  const stored = [...initial];

  return {
    stored,
    repository: {
      saveRun: vi.fn((record: RunRecord) => {
        stored.push(record);
        return Promise.resolve();
      }),
      listRuns: vi.fn(() => Promise.resolve([...stored])),
      deleteRun: vi.fn((id: string) => {
        const index = stored.findIndex((run) => run.id === id);

        if (index >= 0) {
          stored.splice(index, 1);
        }

        return Promise.resolve();
      }),
      clearRuns: vi.fn(() => {
        stored.length = 0;
        return Promise.resolve();
      }),
    },
  };
}

describe('useRunHistory', () => {
  it('loads the stored runs on creation', async () => {
    const { repository } = createRepository([makeRun({ id: 'saved' })]);
    const history = useRunHistory(repository);

    await flushPromises();

    expect(history.runs.value.map((run) => run.id)).toEqual(['saved']);
    expect(history.isLoading.value).toBe(false);
    expect(history.errorMessage.value).toBeNull();
  });

  it('records a run, then reloads the list', async () => {
    const { repository, stored } = createRepository();
    const history = useRunHistory(repository);

    await flushPromises();
    await history.record(makeRun({ id: 'new-run', seed: 5 }));

    expect(stored.map((run) => run.id)).toEqual(['new-run']);
    expect(history.runs.value.map((run) => run.id)).toEqual(['new-run']);
    expect(history.isLoading.value).toBe(false);
  });

  it('removes one run and clears them all', async () => {
    const { repository, stored } = createRepository([
      makeRun({ id: 'keep' }),
      makeRun({ id: 'drop' }),
    ]);
    const history = useRunHistory(repository);

    await flushPromises();
    await history.remove('drop');

    expect(stored.map((run) => run.id)).toEqual(['keep']);

    await history.clearAll();

    expect(stored).toEqual([]);
    expect(history.runs.value).toEqual([]);
  });

  it('refreshes on demand', async () => {
    const { repository, stored } = createRepository();
    const history = useRunHistory(repository);

    await flushPromises();
    stored.push(makeRun({ id: 'later' }));
    await history.refresh();

    expect(history.runs.value.map((run) => run.id)).toEqual(['later']);
  });

  it('explains storage that is unavailable', async () => {
    const repository: RunRepository = {
      saveRun: vi.fn(() => Promise.resolve()),
      listRuns: vi.fn(() =>
        Promise.reject(new StorageUnavailableError('Run history is blocked by this browser.')),
      ),
      deleteRun: vi.fn(() => Promise.resolve()),
      clearRuns: vi.fn(() => Promise.resolve()),
    };
    const history = useRunHistory(repository);

    await flushPromises();

    expect(history.errorMessage.value).toBe('Run history is blocked by this browser.');
    expect(history.runs.value).toEqual([]);
  });

  it('falls back to a generic message for unexpected failures', async () => {
    const repository: RunRepository = {
      saveRun: vi.fn(() => Promise.reject(new Error('quota exceeded'))),
      listRuns: vi.fn(() => Promise.resolve([])),
      deleteRun: vi.fn(() => Promise.resolve()),
      clearRuns: vi.fn(() => Promise.resolve()),
    };
    const history = useRunHistory(repository);

    await flushPromises();
    await history.record(makeRun());

    expect(history.errorMessage.value).toContain('could not be loaded');
    expect(history.isLoading.value).toBe(false);
  });
});
