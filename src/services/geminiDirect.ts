import {
  buildGeminiRequestBody,
  DEFAULT_GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
  geminiEndpoint,
  parseGeminiAnswer,
} from '../../shared/geminiProtocol';
import type { EvaluationPayload, FetchLike, ModelEvaluation } from './evaluateApi';

/** Why a direct call to Gemini failed. */
export type GeminiDirectFailureKind = 'invalid-key' | 'quota' | 'timeout' | 'network' | 'malformed';

/** Options of {@link requestDirectModelAnswer}, injectable for tests. */
export interface GeminiDirectOptions {
  /** Replaces the global `fetch`. */
  readonly fetchImpl?: FetchLike;
  /** Replaces the default 15 second timeout. */
  readonly timeoutMs?: number;
  /** Replaces the default model. */
  readonly model?: string;
}

const MESSAGES: Readonly<Record<GeminiDirectFailureKind, string>> = {
  'invalid-key': 'Gemini rejected this API key. Check the key and try again.',
  quota: 'The Gemini quota for this key is exhausted. Wait a moment and try again.',
  timeout: 'Gemini did not answer in time. Try again.',
  network: 'Gemini could not be reached. Check your connection and try again.',
  malformed: 'Gemini returned an answer that could not be read.',
};

/**
 * Typed failure of a browser-side Gemini call.
 *
 * The message is fixed text: the API key is never part of it.
 */
export class GeminiDirectError extends Error {
  /** Category of the failure. */
  readonly kind: GeminiDirectFailureKind;

  /**
   * @param kind - Category of the failure.
   */
  constructor(kind: GeminiDirectFailureKind) {
    super(MESSAGES[kind]);
    this.name = 'GeminiDirectError';
    this.kind = kind;
  }
}

/** True when a rejected fetch was caused by the abort timeout. */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * Maps an HTTP status of the Gemini API onto a typed failure.
 *
 * @param status - Status code returned by Gemini.
 * @returns Failure to throw.
 */
function statusError(status: number): GeminiDirectError {
  if (status === 400 || status === 401 || status === 403) {
    return new GeminiDirectError('invalid-key');
  }

  if (status === 429) {
    return new GeminiDirectError('quota');
  }

  return new GeminiDirectError('malformed');
}

/**
 * Returns the trimmed key, or throws when the field is empty.
 *
 * @param apiKey - Raw key from the panel.
 * @returns Usable key.
 * @throws {GeminiDirectError} When no key was supplied.
 */
function requireKey(apiKey: string): string {
  const key = apiKey.trim();

  if (key.length === 0) {
    throw new GeminiDirectError('invalid-key');
  }

  return key;
}

/**
 * Picks the configured model or the default one.
 *
 * @param model - Optional model identifier.
 * @returns Model to call.
 */
function resolveModel(model: string | undefined): string {
  const trimmed = model?.trim() ?? '';

  return trimmed.length > 0 ? trimmed : DEFAULT_GEMINI_MODEL;
}

/**
 * Reads the numeric answer out of an upstream response.
 *
 * @param response - Successful Gemini response.
 * @returns The parsed answer.
 * @throws {GeminiDirectError} When the answer cannot be read.
 */
async function readModelAnswer(response: Response): Promise<number> {
  const parsed = parseGeminiAnswer(await response.text());

  if (!parsed.ok) {
    throw new GeminiDirectError('malformed');
  }

  return parsed.answer;
}

/**
 * Posts the chart and question straight to Gemini with a client-side timeout.
 *
 * @param payload - Image and question to evaluate.
 * @param apiKey - Key supplied by the user for this tab only.
 * @param options - Resolved collaborators.
 * @param options.fetchImpl - Fetch implementation to use.
 * @param options.timeoutMs - Abort budget.
 * @param options.model - Model identifier.
 * @returns Upstream response.
 */
async function postToGemini(
  payload: EvaluationPayload,
  apiKey: string,
  options: {
    readonly fetchImpl: FetchLike;
    readonly timeoutMs: number;
    readonly model: string;
  },
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, options.timeoutMs);

  try {
    return await options.fetchImpl(geminiEndpoint(options.model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: buildGeminiRequestBody(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks Gemini to answer one chart question directly from the browser.
 *
 * Used where no server route exists: the key travels in the `x-goog-api-key`
 * header only, never in the URL, a log line or an error message.
 *
 * @param payload - Base64 PNG and question text.
 * @param apiKey - Key supplied by the user.
 * @param options - Optional fetch implementation, timeout and model overrides.
 * @returns Numeric answer and the model that produced it.
 * @throws {GeminiDirectError} For an invalid key, quota, timeout, network or unusable answer.
 */
export async function requestDirectModelAnswer(
  payload: EvaluationPayload,
  apiKey: string,
  options: GeminiDirectOptions = {},
): Promise<ModelEvaluation> {
  const key = requireKey(apiKey);
  const resolvedModel = resolveModel(options.model);
  let response: Response;

  try {
    response = await postToGemini(payload, key, {
      fetchImpl: options.fetchImpl ?? fetch,
      timeoutMs: options.timeoutMs ?? GEMINI_TIMEOUT_MS,
      model: resolvedModel,
    });
  } catch (error: unknown) {
    throw new GeminiDirectError(isAbortError(error) ? 'timeout' : 'network');
  }

  if (!response.ok) {
    throw statusError(response.status);
  }

  return { modelAnswer: await readModelAnswer(response), model: resolvedModel };
}
