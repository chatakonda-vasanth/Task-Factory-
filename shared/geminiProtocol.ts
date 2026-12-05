/**
 * Protocol shared by the server-side Gemini client and the browser-side
 * direct client.
 *
 * The prompt, the request body and the answer parsing live here exactly once so
 * both callers ask the same question and read the same answer. This module is
 * environment neutral: no Node built-ins, no DOM and no framework imports.
 */

/** Model used when no model is configured. */
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
/** Budget for one upstream call, in milliseconds. */
export const GEMINI_TIMEOUT_MS = 15_000;
/** Base URL of the Gemini REST API; the key is never appended to it. */
export const GEMINI_ENDPOINT_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Instructions sent before the question on every request. */
export const GEMINI_PROMPT = [
  'You are reading a bar chart image.',
  'Answer the question using only the values in the chart.',
  'Reply with JSON that matches {"answer": <number>} and nothing else.',
  'The answer must be a single number, without units or thousands separators.',
].join(' ');

/** Image and question sent to the model. */
export interface GeminiPromptPayload {
  /** PNG image encoded as base64 without a data URI prefix. */
  readonly imageBase64: string;
  /** Question shown to the model. */
  readonly questionText: string;
}

/** Why an answer payload could not be turned into a number. */
export type GeminiAnswerFailure =
  'unreadable-payload' | 'empty-answer' | 'unreadable-json' | 'no-number';

/** Result of reading one Gemini response body. */
export type GeminiAnswerResult =
  | { readonly ok: true; readonly answer: number }
  | { readonly ok: false; readonly reason: GeminiAnswerFailure };

/**
 * Builds the URL of one `generateContent` call.
 *
 * @param model - Model identifier, e.g. `gemini-2.5-flash`.
 * @returns Absolute endpoint URL without credentials.
 */
export function geminiEndpoint(model: string): string {
  return `${GEMINI_ENDPOINT_BASE}/${model}:generateContent`;
}

/**
 * Builds the JSON request body sent to Gemini.
 *
 * @param payload - Image and question to evaluate.
 * @returns Serialised request body.
 */
export function buildGeminiRequestBody(payload: GeminiPromptPayload): string {
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: `${GEMINI_PROMPT}\n\nQuestion: ${payload.questionText}` },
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
 * Reads the first entry of an array-shaped value.
 *
 * @param value - Value to inspect.
 * @returns The first entry, or `undefined` when the value is not a non-empty array.
 */
function firstEntry(value: unknown): unknown {
  return Array.isArray(value) && value.length > 0 ? value[0] : undefined;
}

/**
 * Reads the first text part of a Gemini candidate list.
 *
 * @param payload - Parsed response body.
 * @returns The text part, or `undefined` when the payload has none.
 */
function firstTextPart(payload: unknown): string | undefined {
  const candidate = firstEntry(asRecord(payload)?.['candidates']);
  const parts = asRecord(asRecord(candidate)?.['content'])?.['parts'];
  const text = asRecord(firstEntry(parts))?.['text'];

  return typeof text === 'string' && text.length > 0 ? text : undefined;
}

/**
 * Reads the numeric answer out of a raw Gemini response body.
 *
 * Shared by the server handler and the browser direct client so both accept
 * exactly the same upstream shapes.
 *
 * @param raw - Raw response body.
 * @returns The answer, or the reason it could not be read.
 */
export function parseGeminiAnswer(raw: string): GeminiAnswerResult {
  let payload: unknown;

  try {
    payload = JSON.parse(raw) as unknown;
  } catch {
    return { ok: false, reason: 'unreadable-payload' };
  }

  const text = firstTextPart(payload);

  if (text === undefined) {
    return { ok: false, reason: 'empty-answer' };
  }

  let answerPayload: unknown;

  try {
    answerPayload = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: 'unreadable-json' };
  }

  const answer = asRecord(answerPayload)?.['answer'];

  if (typeof answer !== 'number' || !Number.isFinite(answer)) {
    return { ok: false, reason: 'no-number' };
  }

  return { ok: true, answer };
}
