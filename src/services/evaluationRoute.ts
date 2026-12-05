import {
  EvaluationRequestError,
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
 * The server endpoint is tried first so a deployment with a server-side key
 * keeps the key out of the browser. Only when that route does not exist
 * (a 404 or a non-JSON answer, both reported as `unavailable`) and the user
 * supplied a key does the browser call Gemini directly.
 *
 * @param payload - Base64 PNG and question text.
 * @param options - Route credentials and fetch overrides.
 * @returns Numeric answer and the model that produced it.
 * @throws {EvaluationRequestError} When the server route is unavailable and no key was supplied.
 */
export async function requestEvaluation(
  payload: EvaluationPayload,
  options: EvaluationRouteOptions = {},
): Promise<ModelEvaluation> {
  try {
    return await requestModelEvaluation(payload, options);
  } catch (error: unknown) {
    if (!(error instanceof EvaluationRequestError) || error.kind !== 'unavailable') {
      throw error;
    }

    const key = options.apiKey?.trim() ?? '';

    if (key.length === 0) {
      throw error;
    }

    return requestDirectModelAnswer(payload, key, options);
  }
}
