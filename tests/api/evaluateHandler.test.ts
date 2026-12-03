// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHandler } from '../../api/evaluate';
import { createRateLimiter } from '../../api/_lib/rateLimit';
import type { ApiRequestLike, ApiResponseLike } from '../../api/_lib/httpTypes';

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const validBody = { imageBase64: PNG_BASE64, questionText: 'Which bar is tallest?' };

/** Captured response written by a fake response object. */
interface RecordedResponse {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

/**
 * Builds a response object that records what the handler writes.
 *
 * @returns The fake response and its recording.
 */
function createResponseRecorder(): { res: ApiResponseLike; recorded: RecordedResponse } {
  const recorded: RecordedResponse = { status: 0, body: null, headers: {} };
  const res: ApiResponseLike = {
    setHeader(name: string, value: string): unknown {
      recorded.headers[name] = value;
      return res;
    },
    status(code: number): ApiResponseLike {
      recorded.status = code;
      return res;
    },
    json(body: unknown): unknown {
      recorded.body = body;
      return res;
    },
  };

  return { res, recorded };
}

/**
 * Builds an incoming request from the same client address.
 *
 * @param method - HTTP method.
 * @param body - Parsed request body.
 * @returns Request object.
 */
function createRequest(method: string, body?: unknown): ApiRequestLike {
  return { method, headers: { 'x-forwarded-for': '203.0.113.7' }, body };
}

/** Gemini success payload used by the stubbed upstream call. */
const geminiResponse = (): Response =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"answer": 7}' }] } }] }),
    { status: 200 },
  );

describe('POST /api/evaluate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers 405 for any other method and advertises POST', async () => {
    const handler = createHandler();
    const { res, recorded } = createResponseRecorder();

    await handler(createRequest('GET'), res);

    expect(recorded.status).toBe(405);
    expect(recorded.headers['Allow']).toBe('POST');
    expect(recorded.headers['Cache-Control']).toBe('no-store');
    expect(recorded.headers['X-Content-Type-Options']).toBe('nosniff');
    expect(recorded.body).toEqual({ error: 'Use POST to evaluate a chart task.' });
  });

  it('answers 400 for an invalid body', async () => {
    const handler = createHandler();
    const { res, recorded } = createResponseRecorder();

    const notPng = Buffer.from('this is not a png file').toString('base64');

    await handler(createRequest('POST', { imageBase64: notPng, questionText: 'Which bar?' }), res);

    expect(recorded.status).toBe(400);
    expect(recorded.body).toEqual({ error: 'The chart image must be a PNG.' });
  });

  it('answers 429 with Retry-After once the client is over budget', async () => {
    const handler = createHandler({ limiter: createRateLimiter(1, 60_000) });
    const { res } = createResponseRecorder();

    await handler(createRequest('POST', validBody), res);
    const second = createResponseRecorder();

    await handler(createRequest('POST', validBody), second.res);

    expect(second.recorded.status).toBe(429);
    expect(second.recorded.headers['Retry-After']).toBe('60');
    expect(second.recorded.body).toEqual({
      error: 'Too many evaluation requests. Wait a moment and try again.',
    });
  });

  it('answers 500 without leaking configuration details when the key is missing', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const handler = createHandler();
    const { res, recorded } = createResponseRecorder();

    await handler(createRequest('POST', validBody), res);

    expect(recorded.status).toBe(500);
    expect(recorded.body).toEqual({
      error: 'The evaluation service is not configured. Ask the operator to set GEMINI_API_KEY.',
    });
  });

  it('answers 200 with the model answer', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');

    const fetchImpl = vi.fn(() => Promise.resolve(geminiResponse()));
    const handler = createHandler({ gemini: { fetchImpl } });
    const { res, recorded } = createResponseRecorder();

    await handler(createRequest('POST', validBody), res);

    expect(recorded.status).toBe(200);
    expect(recorded.body).toEqual({ modelAnswer: 7, model: 'gemini-2.5-flash' });
    expect(recorded.headers['Content-Type']).toBe('application/json; charset=utf-8');
    expect(recorded.headers['Cache-Control']).toBe('no-store');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('answers 502 when the model service fails', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');

    const fetchImpl = vi.fn(() => Promise.resolve(new Response('boom', { status: 500 })));
    const handler = createHandler({ gemini: { fetchImpl } });
    const { res, recorded } = createResponseRecorder();

    await handler(createRequest('POST', validBody), res);

    expect(recorded.status).toBe(502);
    expect(recorded.body).toEqual({ error: 'The model service could not answer right now.' });
  });
});
