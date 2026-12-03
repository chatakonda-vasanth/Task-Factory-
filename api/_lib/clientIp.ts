import type { ApiRequestLike } from './httpTypes.js';

/** Key used when the platform exposes no client address at all. */
const UNKNOWN_CLIENT = 'unknown';

/**
 * Reads the client IP used as the rate-limit key.
 *
 * Vercel sets `x-forwarded-for`; the first entry is the original client. The
 * socket address is only a fallback for local runs.
 *
 * @param req - Incoming request.
 * @returns Best available client identifier.
 */
export function readClientIp(req: ApiRequestLike): string {
  const forwarded = req.headers['x-forwarded-for'];
  const header = Array.isArray(forwarded) ? forwarded.join(',') : forwarded;
  const first = header?.split(',')[0]?.trim() ?? '';

  if (first.length > 0) {
    return first;
  }

  return req.socket?.remoteAddress ?? UNKNOWN_CLIENT;
}
