// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { requestEvaluation } from '../../src/services/evaluationRoute';
import type { FetchLike } from '../../src/services/evaluateApi';

const payload = { imageBase64: 'abc123', questionText: 'Which bar is tallest?' };
const apiKey = 'user-key-456';

/** Server route answer body. */
const SERVER_BODY = JSON.stringify({ modelAnswer: 7, model: 'gemini-2.5-flash' });

/** Gemini answer body. */
const GEMINI_BODY = JSON.stringify({
  candidates: [{ content: { parts: [{ text: '{"answer": 42}' }] } }],
});

describe('requestEvaluation', () => {
  it('uses the server route when it answers', async () => {
    const fetchImpl = vi.fn<FetchLike>(() =>
      Promise.resolve(new Response(SERVER_BODY, { status: 200 })),
    );

    await expect(requestEvaluation(payload, { fetchImpl, apiKey })).resolves.toEqual({
      modelAnswer: 7,
      model: 'gemini-2.5-flash',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe('/api/evaluate');
  });

  it('falls back to the direct route when the server route is missing', async () => {
    const fetchImpl = vi.fn<FetchLike>((url) =>
      Promise.resolve(
        url === '/api/evaluate'
          ? new Response('', { status: 404 })
          : new Response(GEMINI_BODY, { status: 200 }),
      ),
    );

    await expect(requestEvaluation(payload, { fetchImpl, apiKey })).resolves.toEqual({
      modelAnswer: 42,
      model: 'gemini-2.5-flash',
    });

    const directCall = fetchImpl.mock.calls[1];

    expect(directCall?.[0]).toContain('generativelanguage.googleapis.com');
    expect(directCall?.[1].headers).toEqual(expect.objectContaining({ 'x-goog-api-key': apiKey }));
  });

  it('falls back when the server route answers with non-JSON HTML', async () => {
    const fetchImpl = vi.fn<FetchLike>((url) =>
      Promise.resolve(
        url === '/api/evaluate'
          ? new Response('<!doctype html>', { status: 200 })
          : new Response(GEMINI_BODY, { status: 200 }),
      ),
    );

    await expect(requestEvaluation(payload, { fetchImpl, apiKey })).resolves.toMatchObject({
      modelAnswer: 42,
    });
  });

  it('keeps the not-available error when the server route is missing and no key exists', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(new Response('', { status: 404 })));

    await expect(requestEvaluation(payload, { fetchImpl })).rejects.toMatchObject({
      kind: 'unavailable',
      message: 'The evaluation service is not available on this deployment.',
    });
    await expect(requestEvaluation(payload, { fetchImpl, apiKey: '   ' })).rejects.toMatchObject({
      kind: 'unavailable',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not fall back when the server route failed for another reason', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.resolve(new Response('', { status: 503 })));

    await expect(requestEvaluation(payload, { fetchImpl, apiKey })).rejects.toMatchObject({
      kind: 'server',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('surfaces a typed direct failure when the key is rejected', async () => {
    const fetchImpl = vi.fn<FetchLike>((url) =>
      Promise.resolve(
        url === '/api/evaluate'
          ? new Response('', { status: 404 })
          : new Response('', { status: 403 }),
      ),
    );

    await expect(requestEvaluation(payload, { fetchImpl, apiKey })).rejects.toMatchObject({
      name: 'GeminiDirectError',
      kind: 'invalid-key',
    });
  });
});
