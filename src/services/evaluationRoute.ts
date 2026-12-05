import {
  requestModelEvaluation,
  type EvaluationPayload,
  type FetchLike,
  type ModelEvaluation,
} from './evaluateApi';
import { requestDirectModelAnswer } from './geminiDirect';

/** Options shared by both evaluation routes. */
export interface EvaluationRouteOptions {
  /** Replaces the global `fetch`. */
  readonly fetchImpl?: FetchLike;
  /** Replaces the default timeout. */
  readonly timeoutMs?: number;
  /** Key supplied by the user; an empty or missing key never enables direct mode. */
  readonly apiKey?: string;
  /** Model used by the direct route. */
  readonly model?: string;
}

/**
 * Evaluates one chart task through the best available route.
 *
 * When the user supplied their own key, Gemini is called directly from the
 * browser and the server endpoint is never probed. Otherwise the server route
 * is used, which may report `unavailable` on static hosts.
 *
 * @param payload - Base64 PNG and question text.
 * @param options - Route credentials and fetch overrides.
 * @returns Numeric answer and the model that produced it.
 * @throws {EvaluationRequestError} When no key is supplied and the server route is unavailable.
 */
export async function requestEvaluation(
  payload: EvaluationPayload,
  options: EvaluationRouteOptions = {},
): Promise<ModelEvaluation> {
  const key = options.apiKey?.trim() ?? '';

  if (key.length > 0) {
    return requestDirectModelAnswer(payload, key, options);
  }

  return requestModelEvaluation(payload, options);
}
