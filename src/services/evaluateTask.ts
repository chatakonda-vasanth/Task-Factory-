import type { TaskPackage } from '../engine';
import { svgToPngBase64 } from '../evaluation/svgToPng';
import type { ModelEvaluation } from './evaluateApi';
import { requestEvaluation, type EvaluationRouteOptions } from './evaluationRoute';

/** Options accepted by {@link evaluateTask}. */
export type EvaluateTaskOptions = EvaluationRouteOptions;

/**
 * Rasterises a task's chart and asks the model to answer its question.
 *
 * Single checks and batch runs share this path, so both send exactly the same
 * payload, use the same route selection and receive the same result shape.
 *
 * @param task - Task to evaluate.
 * @param options - Optional fetch, timeout, model and user-key overrides.
 * @returns Model answer and model name.
 */
export async function evaluateTask(
  task: TaskPackage,
  options: EvaluateTaskOptions = {},
): Promise<ModelEvaluation> {
  const imageBase64 = await svgToPngBase64(task.image);

  return requestEvaluation({ imageBase64, questionText: task.question.prompt }, options);
}
