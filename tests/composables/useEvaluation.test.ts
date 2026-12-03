import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { useEvaluation } from '../../src/composables/useEvaluation';
import { createTaskPackage, type TaskPackage } from '../../src/engine';
import { EvaluationRequestError, type ModelEvaluation } from '../../src/services/evaluateApi';
import type { RunRecord } from '../../src/storage/runRepository';

const task = createTaskPackage({ difficulty: 'easy', seed: 42 });

/**
 * Creates a fake model that echoes the verified answer.
 *
 * @returns Evaluate mock.
 */
function createEvaluate(): ReturnType<
  typeof vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>
> {
  return vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>((evaluated) =>
    Promise.resolve({ modelAnswer: evaluated.answer.value, model: 'gemini-test' }),
  );
}

/**
 * Creates a fake repository that accepts every save.
 *
 * @returns Save mock.
 */
function createSaveRun(): ReturnType<typeof vi.fn<(record: RunRecord) => Promise<void>>> {
  return vi.fn<(record: RunRecord) => Promise<void>>(() => Promise.resolve());
}

describe('useEvaluation', () => {
  it('grades the answer and stores the run in the history', async () => {
    const taskRef = ref<TaskPackage | null>(task);
    const evaluate = createEvaluate();
    const saveRun = createSaveRun();
    const controller = useEvaluation(taskRef, { evaluate, saveRun });

    await controller.evaluate();

    expect(controller.status.value).toBe('graded');
    expect(controller.grade.value).toMatchObject({
      correct: true,
      expected: task.answer.value,
      actual: task.answer.value,
    });
    expect(saveRun).toHaveBeenCalledTimes(1);

    const record = saveRun.mock.calls[0]?.[0];

    expect(record).toMatchObject({
      seed: 42,
      difficulty: 'easy',
      questionKind: task.question.kind,
      expectedAnswer: task.answer.value,
      modelAnswer: task.answer.value,
      correct: true,
      model: 'gemini-test',
    });
    expect(typeof record?.createdAt).toBe('string');
    expect(record?.id.length).toBeGreaterThan(0);
  });

  it('stores an incorrect answer so the dashboard counts it', async () => {
    const taskRef = ref<TaskPackage | null>(task);
    const evaluate = vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>(() =>
      Promise.resolve({ modelAnswer: task.answer.value + 5, model: 'gemini-test' }),
    );
    const saveRun = createSaveRun();
    const controller = useEvaluation(taskRef, { evaluate, saveRun });

    await controller.evaluate();

    expect(controller.grade.value?.correct).toBe(false);
    expect(saveRun.mock.calls[0]?.[0]).toMatchObject({ correct: false });
  });

  it('keeps the grade when storage is unavailable', async () => {
    const taskRef = ref<TaskPackage | null>(task);
    const saveRun = vi.fn<(record: RunRecord) => Promise<void>>(() =>
      Promise.reject(new Error('IndexedDB is blocked')),
    );
    const controller = useEvaluation(taskRef, { evaluate: createEvaluate(), saveRun });

    await controller.evaluate();

    expect(saveRun).toHaveBeenCalledTimes(1);
    expect(controller.status.value).toBe('graded');
    expect(controller.grade.value?.correct).toBe(true);
    expect(controller.errorMessage.value).toBeNull();
  });

  it('reports a failed model request without storing anything', async () => {
    const taskRef = ref<TaskPackage | null>(task);
    const saveRun = createSaveRun();
    const evaluate = vi.fn<(task: TaskPackage) => Promise<ModelEvaluation>>(() =>
      Promise.reject(new EvaluationRequestError('server')),
    );
    const controller = useEvaluation(taskRef, { evaluate, saveRun });

    await controller.evaluate();

    expect(controller.status.value).toBe('error');
    expect(controller.errorMessage.value).toContain('evaluation service failed');
    expect(controller.grade.value).toBeNull();
    expect(saveRun).not.toHaveBeenCalled();
  });

  it('does nothing without a task and resets when the task changes', async () => {
    const taskRef = ref<TaskPackage | null>(null);
    const evaluate = createEvaluate();
    const controller = useEvaluation(taskRef, { evaluate, saveRun: createSaveRun() });

    expect(controller.canEvaluate.value).toBe(false);

    await controller.evaluate();

    expect(evaluate).not.toHaveBeenCalled();

    taskRef.value = task;
    await controller.evaluate();

    expect(controller.canEvaluate.value).toBe(true);
    expect(controller.status.value).toBe('graded');

    taskRef.value = createTaskPackage({ difficulty: 'hard', seed: 7 });
    await nextTick();

    expect(controller.status.value).toBe('idle');
    expect(controller.grade.value).toBeNull();
  });
});
