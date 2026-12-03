import type { TaskPackage } from '../engine';
import { gradeAnswer } from '../evaluation/gradeAnswer';
import type { ModelEvaluation } from '../services/evaluateApi';
import { createRunId, type RunRecord } from './runRepository';

/**
 * Builds the record stored for one graded task.
 *
 * Single checks and batch runs share this function so both persist exactly the
 * same shape.
 *
 * @param task - Evaluated task.
 * @param result - Model answer and model name.
 * @returns Run ready to persist.
 */
export function createRunRecord(task: TaskPackage, result: ModelEvaluation): RunRecord {
  const grade = gradeAnswer({ expected: task.answer.value, actual: result.modelAnswer });

  return {
    id: createRunId(),
    createdAt: new Date().toISOString(),
    seed: task.seed,
    difficulty: task.difficulty,
    questionKind: task.question.kind,
    expectedAnswer: grade.expected,
    modelAnswer: grade.actual,
    correct: grade.correct,
    model: result.model,
  };
}
