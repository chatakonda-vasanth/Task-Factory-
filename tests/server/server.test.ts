// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createServer } from '../../server/index';
import http from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Static root created for the test run so no build output is required. */
let staticRoot: string;

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Issues a raw HTTP request without URL normalization. */
function rawRequest(
  baseUrl: string,
  method: string,
  requestPath: string,
  body?: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        method,
        path: requestPath,
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];

        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );

    req.on('error', reject);

    if (body !== undefined) {
      req.write(body);
    }

    req.end();
  });
}

const validBody = { imageBase64: PNG_BASE64, questionText: 'Which bar is tallest?' };

/** Starts the server on an ephemeral port and returns its base URL and closer. */
async function startServer(
  deps: Parameters<typeof createServer>[0] = {},
  root: string = staticRoot,
): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = createServer(deps, root);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });

  const address = server.address();

  if (address === null || typeof address === 'string') {
    throw new Error('Server did not bind to a port.');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;

  const close = (): Promise<void> =>
    new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

  return { baseUrl, close };
}

describe('Node server', () => {
  let close: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    staticRoot = await mkdtemp(path.join(tmpdir(), 'chartsight-static-'));
    await writeFile(
      path.join(staticRoot, 'index.html'),
      '<!doctype html><html><head><title>Test</title></head><body></body></html>',
      'utf8',
    );
    await mkdir(path.join(staticRoot, 'assets'));
    await writeFile(path.join(staticRoot, 'assets', 'app.css'), 'body { color: #000; }', 'utf8');
  });

  afterAll(async () => {
    await rm(staticRoot, { recursive: true, force: true });
  });

  afterEach(async () => {
    if (close !== undefined) {
      await close();
    }
  });

  it('serves a static file from the static root with security headers', async () => {
    const started = await startServer();

    close = started.close;
    const response = await fetch(`${started.baseUrl}/index.html`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");

    const text = await response.text();

    expect(text).toContain('<!doctype html');
  });

  it('serves a static asset with its content type', async () => {
    const started = await startServer();

    close = started.close;
    const response = await fetch(`${started.baseUrl}/assets/app.css`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/css');
    expect(await response.text()).toContain('color');
  });

  it('falls back to index.html for an unknown SPA route', async () => {
    const started = await startServer();

    close = started.close;
    const response = await fetch(`${started.baseUrl}/some/deep/route`);

    expect(response.status).toBe(200);
    const text = await response.text();

    expect(text).toContain('<!doctype html');
  });

  it('blocks path traversal with ../', async () => {
    const started = await startServer();

    close = started.close;
    const response = await rawRequest(started.baseUrl, 'GET', '/../package.json');

    expect(response.status).toBe(403);
  });

  it('blocks encoded path traversal', async () => {
    const started = await startServer();

    close = started.close;
    const response = await rawRequest(started.baseUrl, 'GET', '/%2e%2e/%2e%2e/package.json');

    expect(response.status).toBe(403);
  });

  it('answers 405 for a wrong method on /api', async () => {
    const started = await startServer();

    close = started.close;
    const response = await fetch(`${started.baseUrl}/api/evaluate`, { method: 'GET' });

    expect(response.status).toBe(405);
  });

  it('answers 413 for an oversized body', async () => {
    const started = await startServer();

    close = started.close;
    const big = 'a'.repeat(1.6 * 1024 * 1024);
    const response = await fetch(`${started.baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: big, questionText: 'q' }),
    });

    expect(response.status).toBe(413);
  });

  it('answers 400 for an invalid body', async () => {
    const started = await startServer();

    close = started.close;
    const notPng = Buffer.from('this is not a png file').toString('base64');
    const response = await fetch(`${started.baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: notPng, questionText: 'Which bar?' }),
    });

    expect(response.status).toBe(400);
  });

  it('answers 429 after the budget is exhausted', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');

    const geminiResponse = (): Response =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"answer": 7}' }] } }] }),
        { status: 200 },
      );

    const fetchImpl = vi.fn(() => Promise.resolve(geminiResponse()));
    const { createRateLimiter } = await import('../../api/_lib/rateLimit');
    const started = await startServer({
      limiter: createRateLimiter(1, 60_000),
      gemini: { fetchImpl },
    });

    close = started.close;

    await fetch(`${started.baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.7' },
      body: JSON.stringify(validBody),
    });

    const second = await fetch(`${started.baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.7' },
      body: JSON.stringify(validBody),
    });

    expect(second.status).toBe(429);
    vi.unstubAllEnvs();
  });

  it('answers 200 with the model answer using a mocked Gemini client', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');

    const geminiResponse = (): Response =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"answer": 7}' }] } }] }),
        { status: 200 },
      );

    const fetchImpl = vi.fn(() => Promise.resolve(geminiResponse()));
    const started = await startServer({ gemini: { fetchImpl } });

    close = started.close;
    const response = await fetch(`${started.baseUrl}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ modelAnswer: 7, model: 'gemini-2.5-flash' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    vi.unstubAllEnvs();
  });
});
