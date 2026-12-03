import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBatchEvaluation } from '../../src/composables/useBatchEvaluation';
import type { TaskPackage } from '../../src/engine';
import type { ModelEvaluation } from '../../src/services/evaluateApi';
import type { RunRecord } from '../../src/storage/runRepository';

const GAP = 7_000;

/**
 * Creates a fake model that echoes the verified answer.
 *
 * @returns Evaluate mock and its implementation.
 */
function createEvaluate(): ReturnType<
  typeof vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>
> {
  return vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>((task) =>
    Promise.resolve({ modelAnswer: task.answer.value, model: 'gemini-test' }),
  );
}

/**
 * Creates a fake repository that records saved runs.
 *
 * @returns Save mock.
 */
function createSaveRun(): ReturnType<typeof vi.fn<(record: RunRecord) => Promise<void>>> {
  return vi.fn<(record: RunRecord) => Promise<void>>(() => Promise.resolve());
}

describe('useBatchEvaluation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('evaluates every task and stores each result', async () => {
    const evaluate = createEvaluate();
    const saveRun = createSaveRun();
    const batch = useBatchEvaluation({ evaluate, saveRun, gapMs: GAP });

    const pending = batch.start({ count: 3, difficulty: 'easy', startSeed: 100 });

    await vi.advanceTimersByTimeAsync(GAP * 2);
    await pending;

    expect(evaluate).toHaveBeenCalledTimes(3);
    expect(saveRun).toHaveBeenCalledTimes(3);
    expect(batch.completed.value).toBe(3);
    expect(batch.status.value).toBe('completed');
    expect(batch.announcement.value).toContain('Batch finished: 3 of 3');

    const first = saveRun.mock.calls[0]?.[0];

    expect(first).toMatchObject({
      seed: 100,
      difficulty: 'easy',
      correct: true,
      model: 'gemini-test',
      modelAnswer: expect.any(Number) as unknown,
    });
    expect(typeof first?.createdAt).toBe('string');
    expect(saveRun.mock.calls[1]?.[0]?.seed).toBe(101);
  });

  it('rotates through all difficulties', async () => {
    const evaluate = createEvaluate();
    const saveRun = createSaveRun();
    const batch = useBatchEvaluation({ evaluate, saveRun, gapMs: GAP });

    const pending = batch.start({ count: 3, difficulty: 'all', startSeed: 7 });

    await vi.advanceTimersByTimeAsync(GAP * 2);
    await pending;

    expect(saveRun.mock.calls.map((call) => call[0].difficulty)).toEqual([
      'easy',
      'medium',
      'hard',
    ]);
  });

  it('cancels midway and keeps the results already stored', async () => {
    const evaluate = createEvaluate();
    const saveRun = createSaveRun();
    const batch = useBatchEvaluation({ evaluate, saveRun, gapMs: GAP });

    const pending = batch.start({ count: 20, difficulty: 'medium', startSeed: 1 });

    await vi.advanceTimersByTimeAsync(GAP);
    batch.cancel();
    await pending;

    expect(batch.status.value).toBe('cancelled');
    expect(batch.completed.value).toBe(2);
    expect(saveRun).toHaveBeenCalledTimes(2);
    expect(batch.announcement.value).toContain('Batch cancelled after 2 of 20');
  });

  it('continues after a failed call', async () => {
    const evaluate = vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>((task) =>
      task.seed === 101
        ? Promise.reject(new Error('model unavailable'))
        : Promise.resolve({ modelAnswer: task.answer.value, model: 'gemini-test' }),
    );
    const saveRun = createSaveRun();
    const batch = useBatchEvaluation({ evaluate, saveRun, gapMs: GAP });

    const pending = batch.start({ count: 3, difficulty: 'easy', startSeed: 100 });

    await vi.advanceTimersByTimeAsync(GAP * 2);
    await pending;

    expect(evaluate).toHaveBeenCalledTimes(3);
    expect(saveRun).toHaveBeenCalledTimes(2);
    expect(batch.failed.value).toBe(1);
    expect(batch.completed.value).toBe(3);
    expect(batch.status.value).toBe('completed');
    expect(batch.announcement.value).toContain('3 of 3 evaluated, 1 failed');
  });

  it('ignores a start while a batch is running', async () => {
    const evaluate = createEvaluate();
    const batch = useBatchEvaluation({ evaluate, saveRun: createSaveRun(), gapMs: GAP });

    const pending = batch.start({ count: 2, difficulty: 'easy', startSeed: 1 });

    expect(batch.isRunning.value).toBe(true);

    await batch.start({ count: 2, difficulty: 'easy', startSeed: 1 });
    await vi.advanceTimersByTimeAsync(GAP);
    await pending;

    expect(evaluate).toHaveBeenCalledTimes(2);
  });
});
