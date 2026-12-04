import http from 'node:http';
import { existsSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createHandler, type HandlerDependencies } from '../api/_lib/handler.js';
import { SECURITY_HEADERS } from '../api/_lib/securityHeaders.js';
import type { ApiRequestLike, ApiResponseLike } from '../api/_lib/httpTypes.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR =
  [path.resolve(HERE, '..', 'dist'), path.resolve(HERE, '..', '..', 'dist')].find((candidate) =>
    existsSync(path.join(candidate, 'index.html')),
  ) ?? path.resolve(HERE, '..', 'dist');
const MAX_BODY_BYTES = 1.5 * 1024 * 1024;
const DEFAULT_PORT = 3000;

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

/** Applies the shared security headers to a response. */
function applySecurityHeaders(res: http.ServerResponse): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
}

/** Picks a content type from a file extension. */
function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();

  return MIME_TYPES[ext] ?? 'application/octet-stream';
}

/** True when `candidate` resolves inside the static `root`. */
function isInsideStaticRoot(candidate: string, root: string): boolean {
  const relative = path.relative(root, candidate);

  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

/** Sends a 403 response. */
function sendForbidden(res: http.ServerResponse): void {
  res.statusCode = 403;
  res.end('Forbidden');
}

/** Sends a 404 response. */
function sendNotFound(res: http.ServerResponse): void {
  res.statusCode = 404;
  res.end('Not found');
}

/** Reads the request body, enforcing the size limit. Returns null after responding 413. */
async function readBody(
  req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    total += buffer.byteLength;

    if (total > MAX_BODY_BYTES) {
      applySecurityHeaders(res);
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Request body too large.' }));

      return null;
    }

    chunks.push(buffer);
  }

  return Buffer.concat(chunks);
}

/** Parses a body buffer into JSON, or undefined when empty/invalid. */
function parseBody(body: Buffer): unknown {
  try {
    const text = body.toString('utf8');

    return text.length === 0 ? undefined : (JSON.parse(text) as unknown);
  } catch {
    return undefined;
  }
}

/** Builds the request view passed to the shared handler. */
function buildApiRequest(req: http.IncomingMessage, parsed: unknown): ApiRequestLike {
  return {
    method: req.method,
    headers: req.headers,
    body: parsed,
    socket: { remoteAddress: req.socket.remoteAddress },
  };
}

/** Builds the response view passed to the shared handler. */
function buildApiResponse(res: http.ServerResponse): ApiResponseLike {
  const apiRes: ApiResponseLike = {
    setHeader(name: string, value: string): unknown {
      res.setHeader(name, value);

      return apiRes;
    },
    status(code: number): ApiResponseLike {
      res.statusCode = code;

      return apiRes;
    },
    json(bodyValue: unknown): unknown {
      res.end(JSON.stringify(bodyValue));

      return apiRes;
    },
  };

  return apiRes;
}

/** Sends a JSON 404 for an unknown API route. */
function sendApiNotFound(res: http.ServerResponse): void {
  applySecurityHeaders(res);
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: 'Not found.' }));
}

/** Sends a 405 for a non-POST request to the evaluate endpoint. */
function sendApiMethodNotAllowed(res: http.ServerResponse): void {
  applySecurityHeaders(res);
  res.statusCode = 405;
  res.setHeader('Allow', 'POST');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: 'Use POST to evaluate a chart task.' }));
}

/** Handles `/api/*` requests. */
async function handleApi(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  pathname: string,
  handler: ReturnType<typeof createHandler>,
): Promise<void> {
  if (pathname !== '/api/evaluate') {
    sendApiNotFound(res);

    return;
  }

  if (req.method !== 'POST') {
    sendApiMethodNotAllowed(res);

    return;
  }

  const body = await readBody(req, res);

  if (body === null) {
    return;
  }

  const parsed = parseBody(body);
  const apiReq = buildApiRequest(req, parsed);
  const apiRes = buildApiResponse(res);

  applySecurityHeaders(res);
  await handler(apiReq, apiRes);
}

/** Decodes a URL path; returns null and responds 403 on failure. */
function decodePath(pathname: string, res: http.ServerResponse): string | null {
  let decoded: string;

  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    sendForbidden(res);

    return null;
  }

  if (decoded.includes('\0')) {
    sendForbidden(res);

    return null;
  }

  return decoded;
}

/** Resolves the file to serve for a decoded path. */
async function resolveStaticFile(
  candidate: string,
  root: string,
): Promise<{ filePath: string; stats: Stats | undefined }> {
  let filePath = candidate;
  let stats: Stats | undefined;

  try {
    stats = await stat(filePath);

    if (stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      stats = await stat(filePath);
    }
  } catch {
    filePath = path.join(root, 'index.html');

    try {
      stats = await stat(filePath);
    } catch {
      stats = undefined;
    }
  }

  return { filePath, stats };
}

/** Sends a file's contents. */
async function sendFile(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  filePath: string,
  stats: Stats,
): Promise<void> {
  res.statusCode = 200;
  res.setHeader('Content-Type', contentTypeFor(filePath));

  if (req.method === 'HEAD') {
    res.setHeader('Content-Length', String(stats.size));
    res.end();

    return;
  }

  const data = await readFile(filePath);

  res.end(data);
}

/** Serves a file from the static root, falling back to `index.html` for SPA routes. */
async function serveStatic(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  pathname: string,
  root: string,
): Promise<void> {
  applySecurityHeaders(res);

  const decoded = decodePath(pathname, res);

  if (decoded === null) {
    return;
  }

  const candidate = path.resolve(root, `.${decoded}`);

  if (!isInsideStaticRoot(candidate, root)) {
    sendForbidden(res);

    return;
  }

  const { filePath, stats } = await resolveStaticFile(candidate, root);

  if (!isInsideStaticRoot(filePath, root)) {
    sendForbidden(res);

    return;
  }

  if (!stats?.isFile()) {
    sendNotFound(res);

    return;
  }

  await sendFile(req, res, filePath, stats);
}

/**
 * Builds the HTTP server without starting to listen.
 *
 * @param deps Optional handler dependencies (rate limiter, Gemini client).
 * @param staticRoot Directory served for static requests; defaults to the built `dist/`.
 */
export function createServer(
  deps: HandlerDependencies = {},
  staticRoot: string = DIST_DIR,
): http.Server {
  const handler = createHandler(deps);

  return http.createServer((req, res): void => {
    const rawUrl = req.url ?? '/';
    const pathname = rawUrl.split('?')[0] ?? '/';

    void (async (): Promise<void> => {
      try {
        if (pathname.startsWith('/api/')) {
          await handleApi(req, res, pathname, handler);
        } else if (req.method !== 'GET' && req.method !== 'HEAD') {
          applySecurityHeaders(res);
          res.statusCode = 405;
          res.setHeader('Allow', 'GET, HEAD');
          res.end();
        } else {
          await serveStatic(req, res, pathname, staticRoot);
        }
      } catch {
        if (!res.headersSent) {
          applySecurityHeaders(res);
          res.statusCode = 500;
          res.end('Internal Server Error');
        }
      }
    })();
  });
}

const isMainModule = typeof process.argv[1] === 'string' && process.argv[1].endsWith('index.js');

if (isMainModule) {
  const port = Number(process.env['PORT'] ?? String(DEFAULT_PORT));
  const server = createServer();

  const shutdown = (): void => {
    server.close(() => {
      process.exit(0);
    });

    const timer = setTimeout(() => {
      process.exit(0);
    }, 5000);

    timer.unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  server.listen(port, '0.0.0.0');
}
