import { toHttpErrorResponse } from './httpErrors.js';
import type { ApiResponseLike } from './httpTypes.js';

import { SECURITY_HEADERS as PAGE_SECURITY_HEADERS } from './securityHeaders.js';

/** Headers added to every response the API writes. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': PAGE_SECURITY_HEADERS['X-Content-Type-Options'] ?? 'nosniff',
};

/**
 * Writes a JSON response with the security headers applied.
 *
 * @param res - Response object provided by the platform.
 * @param status - HTTP status code.
 * @param body - JSON-serialisable body.
 * @param extraHeaders - Additional headers, such as `Allow` or `Retry-After`.
 */
export function sendJson(
  res: ApiResponseLike,
  status: number,
  body: unknown,
  extraHeaders?: Readonly<Record<string, string>>,
): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }

  for (const [name, value] of Object.entries(extraHeaders ?? {})) {
    res.setHeader(name, value);
  }

  res.status(status).json(body);
}

/**
 * Writes the safe response for a failed evaluation request.
 *
 * @param res - Response object provided by the platform.
 * @param error - Value caught by the handler.
 */
export function sendError(res: ApiResponseLike, error: unknown): void {
  const { status, body, retryAfterSeconds } = toHttpErrorResponse(error);
  const headers =
    retryAfterSeconds === null ? undefined : { 'Retry-After': String(retryAfterSeconds) };

  sendJson(res, status, body, headers);
}
