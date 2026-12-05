// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { createTaskPackage } from '../../src/engine';
import type { FetchLike } from '../../src/services/evaluateApi';
import { evaluateTask } from '../../src/services/evaluateTask';

vi.mock('../../src/evaluation/svgToPng', () => ({
  svgToPngBase64: vi.fn(() => Promise.resolve('cG5nLWJ5dGVz')),
}));

const task = createTaskPackage({ difficulty: 'medium', seed: 11 });

describe('evaluateTask', () => {
  it('sends the rasterised chart and the question prompt', async () => {
    const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(
        new Response(JSON.stringify({ modelAnswer: 42, model: 'gemini-2.5-flash' }), {
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    await expect(evaluateTask(task, { fetchImpl })).resolves.toEqual({
      modelAnswer: 42,
      model: 'gemini-2.5-flash',
    });

    const body = JSON.parse(fetchImpl.mock.calls[0]?.[1].body as string) as Record<string, unknown>;

    expect(body).toEqual({
      imageBase64: 'cG5nLWJ5dGVz',
      questionText: task.question.prompt,
    });
  });

  it('uses the user key directly when the server route is missing', async () => {
    const geminiBody = JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"answer": 42}' }] } }],
    });
    const fetchImpl = vi.fn<FetchLike>((url) =>
      Promise.resolve(
        url === '/api/evaluate'
          ? new Response('', { status: 404 })
          : new Response(geminiBody, { status: 200 }),
      ),
    );

    await expect(evaluateTask(task, { fetchImpl, apiKey: 'user-key' })).resolves.toEqual({
      modelAnswer: 42,
      model: 'gemini-2.5-flash',
    });

    const directCall = fetchImpl.mock.calls[0];

    expect(directCall?.[0]).toContain('generativelanguage.googleapis.com');
    expect(directCall?.[1].headers).toEqual(
      expect.objectContaining({ 'x-goog-api-key': 'user-key' }),
    );
  });
});
