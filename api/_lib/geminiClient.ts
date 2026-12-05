import {
  buildGeminiRequestBody,
  DEFAULT_GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
  geminiEndpoint,
  parseGeminiAnswer,
  type GeminiAnswerFailure,
} from '../../shared/geminiProtocol.js';
import {
  ConfigurationError,
  HttpError,
  UpstreamError,
  UpstreamTimeoutError,
} from './httpErrors.js';
import type { EvaluationPayload } from './validateRequest.js';

export { DEFAULT_GEMINI_MODEL, GEMINI_TIMEOUT_MS };

/** Fetch implementation used to reach the model. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Server-side credentials and model choice. */
export interface GeminiConfig {
  /** API key, read from `GEMINI_API_KEY` only. */
  readonly apiKey: string;
  /** Model identifier, read from `GEMINI_MODEL`. */
  readonly model: string;
}

/** Optional collaborators, injectable for tests. */
export interface GeminiDependencies {
  /** Replaces the global `fetch`. */
  readonly fetchImpl?: FetchLike;
  /** Replaces the default 15 second timeout. */
  readonly timeoutMs?: number;
}

/** Safe message for every reason the shared parser can reject an answer. */
const PARSE_FAILURE_MESSAGES: Readonly<Record<GeminiAnswerFailure, string>> = {
  'unreadable-payload': 'The model service returned an unreadable answer.',
  'empty-answer': 'The model service returned an empty answer.',
  'unreadable-json': 'The model answer was not valid JSON.',
  'no-number': 'The model answer did not contain a number.',
};

/**
 * Reads the Gemini configuration from the process environment.
 *
 * @param env - Environment map, normally `process.env`.
 * @returns Key and model to call.
 * @throws {ConfigurationError} When the API key is missing.
 */
export function readGeminiConfig(env: Readonly<Record<string, string | undefined>>): GeminiConfig {
  const apiKey = env['GEMINI_API_KEY']?.trim() ?? '';

  if (apiKey.length === 0) {
    throw new ConfigurationError();
  }

  const model = env['GEMINI_MODEL']?.trim() ?? '';

  return { apiKey, model: model.length > 0 ? model : DEFAULT_GEMINI_MODEL };
}

/** True when a thrown value is the abort raised by the timeout controller. */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * Translates a transport failure into a typed HTTP error.
 *
 * @param error - Value rejected by `fetch`.
 * @returns Safe HTTP error.
 */
function mapTransportError(error: unknown): HttpError {
  if (error instanceof HttpError) {
    return error;
  }

  return isAbortError(error)
    ? new UpstreamTimeoutError()
    : new UpstreamError('The model service could not be reached. Try again.');
}

/**
 * Parses an upstream HTTP status into a typed error, if it failed.
 *
 * @param status - Status code returned by Gemini.
 * @returns Error to throw, or `null` when the call succeeded.
 */
function statusError(status: number): HttpError | null {
  if (status === 429) {
    return new UpstreamError('The model service is busy right now. Try again shortly.');
  }

  if (status >= 400) {
    return new UpstreamError('The model service could not answer right now.');
  }

  return null;
}

/**
 * Sends one request to Gemini with an abort-based timeout.
 *
 * @param config - Credentials and model.
 * @param body - Serialised request body.
 * @param fetchImpl - Fetch implementation to use.
 * @param timeoutMs - Abort budget.
 * @returns Upstream response.
 */
async function sendRequest(
  config: GeminiConfig,
  body: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetchImpl(geminiEndpoint(config.model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
      body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks Gemini to answer one chart question.
 *
 * The API key never appears in the URL, the returned value or a log line.
 *
 * @param payload - Validated image and question.
 * @param config - Credentials and model.
 * @param deps - Optional fetch implementation and timeout override.
 * @returns Numeric answer produced by the model.
 */
export async function requestModelAnswer(
  payload: EvaluationPayload,
  config: GeminiConfig,
  deps: GeminiDependencies = {},
): Promise<number> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? GEMINI_TIMEOUT_MS;
  let response: Response;

  try {
    response = await sendRequest(config, buildGeminiRequestBody(payload), fetchImpl, timeoutMs);
  } catch (error: unknown) {
    throw mapTransportError(error);
  }

  const failure = statusError(response.status);

  if (failure !== null) {
    throw failure;
  }

  const parsed = parseGeminiAnswer(await response.text());

  if (!parsed.ok) {
    throw new UpstreamError(PARSE_FAILURE_MESSAGES[parsed.reason]);
  }

  return parsed.answer;
}
