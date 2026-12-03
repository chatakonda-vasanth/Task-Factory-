import { z } from 'zod';

import {
  ConfigurationError,
  HttpError,
  UpstreamError,
  UpstreamTimeoutError,
} from './httpErrors.js';
import type { EvaluationPayload } from './validateRequest.js';

/** Model used when `GEMINI_MODEL` is not set. */
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
/** Budget for one upstream call, in milliseconds. */
export const GEMINI_TIMEOUT_MS = 15_000;

const ENDPOINT_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const PROMPT = [
  'You are reading a bar chart image.',
  'Answer the question using only the values in the chart.',
  'Reply with JSON that matches {"answer": <number>} and nothing else.',
  'The answer must be a single number, without units or thousands separators.',
].join(' ');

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

const candidateSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().min(1) })).min(1) }),
      }),
    )
    .min(1),
});

const answerSchema = z.object({ answer: z.number() });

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

/** Builds the JSON request body sent to Gemini. */
function buildRequestBody(payload: EvaluationPayload): string {
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: `${PROMPT}\n\nQuestion: ${payload.questionText}` },
          { inline_data: { mime_type: 'image/png', data: payload.imageBase64 } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { answer: { type: 'NUMBER' } },
        required: ['answer'],
      },
    },
  };

  return JSON.stringify(body);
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
    return await fetchImpl(`${ENDPOINT_BASE}/${config.model}:generateContent`, {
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
 * Extracts the JSON text from a Gemini response payload.
 *
 * @param raw - Raw response body.
 * @returns Text part containing the model answer.
 * @throws {UpstreamError} When the payload has no usable text part.
 */
function extractAnswerText(raw: string): string {
  let payload: unknown;

  try {
    payload = JSON.parse(raw) as unknown;
  } catch {
    throw new UpstreamError('The model service returned an unreadable answer.');
  }

  const parsed = candidateSchema.safeParse(payload);
  const text = parsed.success ? parsed.data.candidates[0]?.content.parts[0]?.text : undefined;

  if (text === undefined) {
    throw new UpstreamError('The model service returned an empty answer.');
  }

  return text;
}

/**
 * Converts the model's JSON answer into a number.
 *
 * @param text - Text part returned by Gemini.
 * @returns The parsed numeric answer.
 * @throws {UpstreamError} When the text is not `{"answer": number}`.
 */
function parseAnswer(text: string): number {
  let payload: unknown;

  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    throw new UpstreamError('The model answer was not valid JSON.');
  }

  const parsed = answerSchema.safeParse(payload);

  if (!parsed.success || !Number.isFinite(parsed.data.answer)) {
    throw new UpstreamError('The model answer did not contain a number.');
  }

  return parsed.data.answer;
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
    response = await sendRequest(config, buildRequestBody(payload), fetchImpl, timeoutMs);
  } catch (error: unknown) {
    throw mapTransportError(error);
  }

  const failure = statusError(response.status);

  if (failure !== null) {
    throw failure;
  }

  const raw = await response.text();

  return parseAnswer(extractAnswerText(raw));
}
