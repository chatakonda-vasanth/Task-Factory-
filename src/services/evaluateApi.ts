/** Endpoint that forwards the chart and question to the model. */
export const EVALUATE_ENDPOINT = '/api/evaluate';
/** Client-side budget for one evaluation, in milliseconds. */
export const EVALUATION_TIMEOUT_MS = 20_000;

/** Why an evaluation request failed. */
export type EvaluationFailureKind =
  'timeout' | 'network' | 'rate-limit' | 'server' | 'invalid' | 'unavailable';

/** Fetch implementation used to reach the API. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Body sent to `/api/evaluate`. */
export interface EvaluationPayload {
  /** Base64 PNG without a data URI prefix. */
  readonly imageBase64: string;
  /** Question shown to the model. */
  readonly questionText: string;
}

/** Successful answer of the evaluation API. */
export interface ModelEvaluation {
  /** Numeric answer produced by the model. */
  readonly modelAnswer: number;
  /** Model that produced the answer. */
  readonly model: string;
}

/** Optional collaborators, injectable for tests. */
export interface EvaluateApiOptions {
  /** Replaces the global `fetch`. */
  readonly fetchImpl?: FetchLike;
  /** Replaces the default client timeout. */
  readonly timeoutMs?: number;
}

const MESSAGES: Readonly<Record<EvaluationFailureKind, string>> = {
  timeout: 'The model did not answer in time. Try again.',
  network: 'The evaluation service could not be reached. Check your connection and try again.',
  'rate-limit': 'Too many evaluations were requested. Wait a moment and try again.',
  server: 'The evaluation service failed. Please try again.',
  invalid: 'The evaluation service returned an unexpected answer.',
  unavailable: 'The evaluation service is not available on this deployment.',
};

/** Typed failure raised by {@link requestModelEvaluation}. */
export class EvaluationRequestError extends Error {
  /** Category of the failure. */
  readonly kind: EvaluationFailureKind;
  /** Seconds the server asked the client to wait, when it said so. */
  readonly retryAfterSeconds: number | null;

  /**
   * @param kind - Category of the failure.
   * @param retryAfterSeconds - Optional `Retry-After` value in seconds.
   */
  constructor(kind: EvaluationFailureKind, retryAfterSeconds: number | null = null) {
    super(MESSAGES[kind]);
    this.name = 'EvaluationRequestError';
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Reads the `Retry-After` header as whole seconds.
 *
 * @param response - Failed response.
 * @returns Parsed seconds, or `null` when absent or unreadable.
 */
function readRetryAfter(response: Response): number | null {
  const header = response.headers.get('retry-after');
  const seconds = header === null ? Number.NaN : Number(header);

  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

/**
 * Reports whether a response advertises a JSON content type.
 *
 * @param response - Response to inspect.
 * @returns `true` when the media type is exactly `application/json`.
 */
function isJsonContentType(response: Response): boolean {
  const raw = response.headers.get('content-type');

  if (raw === null) {
    return false;
  }

  const mediaType = raw.split(';', 1)[0]?.trim().toLowerCase() ?? '';

  return mediaType === 'application/json';
}

/**
 * Builds the typed failure for a non-successful response.
 *
 * @param response - Failed response.
 * @returns Failure describing the response.
 */
async function failureFromResponse(response: Response): Promise<EvaluationRequestError> {
  if (response.status === 404 || response.status === 405 || response.status === 501) {
    return new EvaluationRequestError('unavailable');
  }

  if (response.status === 429) {
    return new EvaluationRequestError('rate-limit', readRetryAfter(response));
  }

  if (response.status >= 500) {
    return new EvaluationRequestError('server');
  }

  if (!isJsonContentType(response)) {
    return new EvaluationRequestError('unavailable');
  }

  const text = await response.text();

  try {
    JSON.parse(text);
  } catch {
    return new EvaluationRequestError('unavailable');
  }

  return new EvaluationRequestError('invalid');
}

/** True when a rejected fetch was caused by the abort timeout. */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * Narrows an unknown value to a plain object.
 *
 * @param value - Value to inspect.
 * @returns The value as a record, or `null`.
 */
function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Type guard for the `/api/evaluate` success body.
 *
 * Hand-written on purpose: validating one response shape must not pull a
 * schema library into the browser bundle.
 *
 * @param value - Parsed response body.
 * @returns `true` when the body holds a numeric answer and a model name.
 */
function isModelEvaluation(value: unknown): value is ModelEvaluation {
  const record = asRecord(value);

  if (record === null) {
    return false;
  }

  const { modelAnswer, model } = record;

  return (
    typeof modelAnswer === 'number' &&
    Number.isFinite(modelAnswer) &&
    typeof model === 'string' &&
    model.trim().length > 0
  );
}

/**
 * Posts the payload with a client-side timeout.
 *
 * @param payload - Image and question to evaluate.
 * @param fetchImpl - Fetch implementation to use.
 * @param timeoutMs - Abort budget.
 * @returns Raw response.
 */
async function postEvaluation(
  payload: EvaluationPayload,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetchImpl(EVALUATE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Parses the model answer out of the API response body.
 *
 * @param response - Successful response.
 * @returns Parsed answer and model name.
 * @throws {EvaluationRequestError} When the body is malformed.
 */
async function readModelEvaluation(response: Response): Promise<ModelEvaluation> {
  let payload: unknown;
  const text = await response.text();

  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    throw new EvaluationRequestError('unavailable');
  }

  if (!isModelEvaluation(payload)) {
    throw new EvaluationRequestError('invalid');
  }

  return { modelAnswer: payload.modelAnswer, model: payload.model };
}

/**
 * Sends a chart task to the evaluation API and reads the model answer.
 *
 * @param payload - Base64 PNG and question text.
 * @param options - Optional fetch implementation and timeout override.
 * @returns Numeric answer and the model that produced it.
 * @throws {EvaluationRequestError} For network, timeout, rate-limit and server failures.
 */
export async function requestModelEvaluation(
  payload: EvaluationPayload,
  options: EvaluateApiOptions = {},
): Promise<ModelEvaluation> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? EVALUATION_TIMEOUT_MS;
  let response: Response;

  try {
    response = await postEvaluation(payload, fetchImpl, timeoutMs);
  } catch (error: unknown) {
    throw new EvaluationRequestError(isAbortError(error) ? 'timeout' : 'network');
  }

  if (!response.ok) {
    throw await failureFromResponse(response);
  }

  if (!isJsonContentType(response)) {
    throw new EvaluationRequestError('unavailable');
  }

  return readModelEvaluation(response);
}
