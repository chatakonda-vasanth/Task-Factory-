// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfigurationError, UpstreamError, UpstreamTimeoutError } from '../../api/_lib/httpErrors';
import {
  DEFAULT_GEMINI_MODEL,
  readGeminiConfig,
  requestModelAnswer,
  type FetchLike,
} from '../../api/_lib/geminiClient';

const payload = {
  imageBase64:
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  questionText: 'Which bar is tallest?',
};

const config = { apiKey: 'test-key', model: 'gemini-test' };

/** Builds a Gemini success payload holding the given answer text. */
function geminiBody(text: string): string {
  return JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] });
}

describe('readGeminiConfig', () => {
  it('falls back to the default model', () => {
    expect(readGeminiConfig({ GEMINI_API_KEY: 'key' })).toEqual({
      apiKey: 'key',
      model: DEFAULT_GEMINI_MODEL,
    });
  });

  it('honours GEMINI_MODEL', () => {
    expect(readGeminiConfig({ GEMINI_API_KEY: ' key ', GEMINI_MODEL: 'gemini-2.5-pro' })).toEqual({
      apiKey: 'key',
      model: 'gemini-2.5-pro',
    });
  });

  it('refuses to run without an API key', () => {
    expect(() => readGeminiConfig({})).toThrow(ConfigurationError);
  });
});

describe('requestModelAnswer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the parsed numeric answer', async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(new Response(geminiBody('{"answer": 42}'), { status: 200 })),
    );

    await expect(requestModelAnswer(payload, config, { fetchImpl })).resolves.toBe(42);

    const call = fetchImpl.mock.calls[0];

    expect(call?.[0]).toContain('models/gemini-test:generateContent');
    expect(call?.[1]).toMatchObject({ method: 'POST' });
    expect(call?.[1].headers).toEqual(expect.objectContaining({ 'x-goog-api-key': 'test-key' }));
    expect(call?.[1].body).toContain('image/png');
  });

  it('maps a timeout to a 504 error', async () => {
    vi.useFakeTimers();

    const fetchImpl: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });

    const pending = requestModelAnswer(payload, config, { fetchImpl, timeoutMs: 1_000 });
    const assertion = expect(pending).rejects.toBeInstanceOf(UpstreamTimeoutError);

    await vi.advanceTimersByTimeAsync(1_000);
    await assertion;
  });

  it('maps an upstream 429 to a busy-message error', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 429 })));

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toMatchObject({
      status: 502,
      message: 'The model service is busy right now. Try again shortly.',
    });
  });

  it('maps an upstream 500 to an upstream error', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 500 })));

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('maps invalid JSON from upstream to an upstream error', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('not json', { status: 200 })));

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toMatchObject({
      message: 'The model service returned an unreadable answer.',
    });
  });

  it('rejects an upstream answer that is not a number', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response(geminiBody('{"answer": "forty-two"}'), { status: 200 })),
    );

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('rejects a response without candidates', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({}), { status: 200 })),
    );

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toMatchObject({
      message: 'The model service returned an empty answer.',
    });
  });

  it('maps a network failure to an upstream error', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new TypeError('failed to fetch')));

    await expect(requestModelAnswer(payload, config, { fetchImpl })).rejects.toMatchObject({
      message: 'The model service could not be reached. Try again.',
    });
  });
});
