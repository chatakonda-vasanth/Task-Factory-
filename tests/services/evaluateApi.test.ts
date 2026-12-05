// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  EVALUATE_ENDPOINT,
  EvaluationRequestError,
  requestModelEvaluation,
} from '../../src/services/evaluateApi';

const payload = { imageBase64: 'abc123', questionText: 'Which bar is tallest?' };

/**
 * Builds a success response body.
 *
 * @param overrides - Fields to override.
 * @returns JSON string accepted by the client guard.
 */
function successBody(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ modelAnswer: 12.5, model: 'gemini-2.5-flash', ...overrides });
}

describe('requestModelEvaluation', () => {
  it('posts the payload and returns the answer with the model name', async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(
        new Response(successBody(), { headers: { 'content-type': 'application/json' } }),
      ),
    );

    await expect(requestModelEvaluation(payload, { fetchImpl })).resolves.toEqual({
      modelAnswer: 12.5,
      model: 'gemini-2.5-flash',
    });

    const call = fetchImpl.mock.calls[0];

    expect(call?.[0]).toBe(EVALUATE_ENDPOINT);
    expect(call?.[1]).toMatchObject({ method: 'POST' });
    expect(JSON.parse(call?.[1].body as string) as unknown).toEqual(payload);
  });

  it('reports a timeout when the request is aborted', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new DOMException('Aborted', 'AbortError')));

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'timeout',
    });
  });

  it('reports a network failure', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new TypeError('failed to fetch')));

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toBeInstanceOf(
      EvaluationRequestError,
    );
    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'network',
    });
  });

  it('reports a rate limit with the advertised retry delay', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response('', { status: 429, headers: { 'retry-after': '7' } })),
    );

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'rate-limit',
      retryAfterSeconds: 7,
      message: 'Too many evaluations were requested. Wait a moment and try again.',
    });
  });

  it('reports a server failure', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 503 })));

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'server',
    });
  });

  it('reports an unavailable service for a non-JSON response', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('not json')));

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'unavailable',
      message: 'The evaluation service is not available on this deployment.',
    });
  });

  it('reports an unavailable service for a 404 response', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 404 })));

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'unavailable',
      message: 'The evaluation service is not available on this deployment.',
    });
  });

  it('rejects a body without a numeric model answer', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        new Response(successBody({ modelAnswer: 'seven' }), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'invalid',
    });
  });

  it('rejects a body without a model name', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        new Response(successBody({ model: '' }), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    await expect(requestModelEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'invalid',
    });
  });
});
