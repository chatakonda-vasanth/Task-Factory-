import type { TaskPackage } from '../engine';
import { svgToPngBase64 } from '../evaluation/svgToPng';
import {
  requestModelEvaluation,
  type EvaluateApiOptions,
  type ModelEvaluation,
} from './evaluateApi';

/**
 * Rasterises a task's chart and asks the model to answer its question.
 *
 * Single checks and batch runs share this path, so both send exactly the same
 * payload and receive the same result shape.
 *
 * @param task - Task to evaluate.
 * @param options - Optional fetch implementation and timeout override.
 * @returns Model answer and model name.
 */
export async function evaluateTask(
  task: TaskPackage,
  options: EvaluateApiOptions = {},
): Promise<ModelEvaluation> {
  const imageBase64 = await svgToPngBase64(task.image);

  return requestModelEvaluation({ imageBase64, questionText: task.question.prompt }, options);
}
