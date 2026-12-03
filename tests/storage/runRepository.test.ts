// @vitest-environment node
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeDatabase, StorageUnavailableError } from '../../src/storage/db';
import { createRunId, runRepository } from '../../src/storage/runRepository';
import { makeRun } from '../helpers/runs';

describe('runRepository', () => {
  beforeEach(async () => {
    await closeDatabase();
    vi.stubGlobal('indexedDB', new IDBFactory());
  });

  afterEach(async () => {
    await closeDatabase();
    vi.unstubAllGlobals();
  });

  it('saves runs and lists them newest first', async () => {
    await runRepository.saveRun(
      makeRun({ id: 'older', createdAt: '2026-01-01T10:00:00.000Z', seed: 1 }),
    );
    await runRepository.saveRun(
      makeRun({ id: 'newest', createdAt: '2026-01-03T10:00:00.000Z', seed: 3 }),
    );
    await runRepository.saveRun(
      makeRun({ id: 'middle', createdAt: '2026-01-02T10:00:00.000Z', seed: 2 }),
    );

    const runs = await runRepository.listRuns();

    expect(runs.map((run) => run.id)).toEqual(['newest', 'middle', 'older']);
    expect(runs[0]).toMatchObject({ seed: 3, correct: true, model: 'gemini-test' });
  });

  it('deletes a single run', async () => {
    await runRepository.saveRun(makeRun({ id: 'keep', createdAt: '2026-01-02T00:00:00.000Z' }));
    await runRepository.saveRun(makeRun({ id: 'drop', createdAt: '2026-01-01T00:00:00.000Z' }));

    await runRepository.deleteRun('drop');

    expect((await runRepository.listRuns()).map((run) => run.id)).toEqual(['keep']);
  });

  it('clears every run', async () => {
    await runRepository.saveRun(makeRun({ id: 'one' }));
    await runRepository.saveRun(makeRun({ id: 'two' }));

    await runRepository.clearRuns();

    await expect(runRepository.listRuns()).resolves.toEqual([]);
  });

  it('reports unavailable storage with a typed error', async () => {
    await closeDatabase();
    vi.stubGlobal('indexedDB', undefined);

    await expect(runRepository.saveRun(makeRun())).rejects.toBeInstanceOf(StorageUnavailableError);
    await expect(runRepository.listRuns()).rejects.toBeInstanceOf(StorageUnavailableError);
  });

  it('creates distinct run identifiers', () => {
    expect(createRunId()).not.toBe(createRunId());
  });
});
