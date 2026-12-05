// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GeminiDirectError, requestDirectModelAnswer } from '../../src/services/geminiDirect';

const payload = { imageBase64: 'abc123', questionText: 'Which bar is tallest?' };
const apiKey = 'user-key-123';

/** Builds a Gemini success payload holding the given answer text. */
function geminiBody(text: string): string {
  return JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] });
}

describe('requestDirectModelAnswer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls Gemini with the key in a header and returns the parsed answer', async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(new Response(geminiBody('{"answer": 42}'), { status: 200 })),
    );

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).resolves.toEqual({
      modelAnswer: 42,
      model: 'gemini-2.5-flash',
    });

    const call = fetchImpl.mock.calls[0];
    const url = call?.[0] ?? '';
    const init = call?.[1];

    expect(url).toContain('generativelanguage.googleapis.com');
    expect(url).toContain('models/gemini-2.5-flash:generateContent');
    expect(url).not.toContain(apiKey);
    expect(url).not.toContain('key=');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual(
      expect.objectContaining({ 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' }),
    );
    expect(init?.body).toContain('image/png');
    expect(init?.body).toContain(payload.questionText);
  });

  it('rejects an empty key without calling the network', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('')));

    await expect(requestDirectModelAnswer(payload, '   ', { fetchImpl })).rejects.toMatchObject({
      kind: 'invalid-key',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reports an invalid key for 400 and 403 responses', async () => {
    for (const status of [400, 403]) {
      const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status })));

      await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
        kind: 'invalid-key',
      });
    }
  });

  it('reports the quota for a 429 response', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 429 })));

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
      kind: 'quota',
    });
  });

  it('aborts after the timeout', async () => {
    vi.useFakeTimers();

    const fetchImpl = (_url: string, init: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    const pending = requestDirectModelAnswer(payload, apiKey, { fetchImpl, timeoutMs: 1_000 });
    const assertion = expect(pending).rejects.toMatchObject({ kind: 'timeout' });

    await vi.advanceTimersByTimeAsync(1_000);
    await assertion;
  });

  it('reports a network failure', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new TypeError('failed to fetch')));

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
      kind: 'network',
    });
  });

  it('reports a malformed answer for unreadable JSON', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('not json', { status: 200 })));

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
      kind: 'malformed',
    });
  });

  it('reports a malformed answer when the answer is not numeric', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response(geminiBody('{"answer": "forty-two"}'), { status: 200 })),
    );

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toBeInstanceOf(
      GeminiDirectError,
    );
    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
      kind: 'malformed',
    });
  });

  it('reports a malformed answer when there are no candidates', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));

    await expect(requestDirectModelAnswer(payload, apiKey, { fetchImpl })).rejects.toMatchObject({
      kind: 'malformed',
    });
  });

  it('never puts the key in an error message', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 403 })));
    const error: unknown = await requestDirectModelAnswer(payload, apiKey, { fetchImpl }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(GeminiDirectError);
    expect((error as Error).message).not.toContain(apiKey);
  });
});
