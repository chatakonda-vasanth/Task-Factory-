/** Requests allowed per window. */
export const RATE_LIMIT_MAX_REQUESTS = 10;
/** Length of the sliding window in milliseconds. */
export const RATE_LIMIT_WINDOW_MS = 60_000;
/** Number of distinct clients tracked before stale entries are pruned. */
const MAX_TRACKED_CLIENTS = 5_000;

/** Outcome of one rate-limit check. */
export interface RateLimitDecision {
  /** Whether the request may proceed. */
  readonly allowed: boolean;
  /** Seconds to wait before retrying; `0` when the request is allowed. */
  readonly retryAfterSeconds: number;
}

/** Sliding-window limiter keyed by client identifier. */
export interface RateLimiter {
  /**
   * Records one request for the key.
   *
   * @param key - Client identifier, usually the IP address.
   * @param now - Current timestamp in milliseconds.
   * @returns Whether the request is allowed.
   */
  readonly check: (key: string, now?: number) => RateLimitDecision;
}

/** Window settings and budget shared by all checks of one limiter. */
interface RateLimitOptions {
  /** Requests allowed per window. */
  readonly maxRequests: number;
  /** Window length in milliseconds. */
  readonly windowMs: number;
}

/** Drops requests that already left the window for one key. */
function recentHits(hits: readonly number[], windowStart: number): number[] {
  return hits.filter((timestamp) => timestamp > windowStart);
}

/**
 * Seconds until the oldest recorded request leaves the window.
 *
 * @param oldest - Timestamp of the oldest request still inside the window.
 * @param windowMs - Window length in milliseconds.
 * @param now - Current timestamp in milliseconds.
 * @returns Whole seconds to advertise through `Retry-After`.
 */
function secondsUntilFree(oldest: number | undefined, windowMs: number, now: number): number {
  if (oldest === undefined) {
    return Math.max(1, Math.ceil(windowMs / 1000));
  }

  return Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
}

/**
 * Records one hit for a key and decides whether it fits the budget.
 *
 * @param hitsByClient - Recorded hits per client.
 * @param key - Client identifier.
 * @param options - Window length and request budget.
 * @param now - Current timestamp in milliseconds.
 * @returns Decision for this request.
 */
function recordHit(
  hitsByClient: Map<string, number[]>,
  key: string,
  options: RateLimitOptions,
  now: number,
): RateLimitDecision {
  const windowStart = now - options.windowMs;
  const hits = recentHits(hitsByClient.get(key) ?? [], windowStart);

  if (hits.length >= options.maxRequests) {
    hitsByClient.set(key, hits);

    return {
      allowed: false,
      retryAfterSeconds: secondsUntilFree(hits[0], options.windowMs, now),
    };
  }

  hits.push(now);
  hitsByClient.set(key, hits);

  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Removes clients whose last request is older than the window.
 *
 * @param hitsByClient - Recorded hits per client.
 * @param windowStart - Timestamp before which entries are stale.
 */
function pruneStaleClients(hitsByClient: Map<string, number[]>, windowStart: number): void {
  if (hitsByClient.size <= MAX_TRACKED_CLIENTS) {
    return;
  }

  for (const [client, hits] of hitsByClient) {
    if (recentHits(hits, windowStart).length === 0) {
      hitsByClient.delete(client);
    }
  }
}

/**
 * Creates an in-memory sliding-window limiter.
 *
 * State lives in the function instance, which is enough to blunt accidental
 * request bursts; a shared store would be needed for hard guarantees.
 *
 * @param maxRequests - Requests allowed per window.
 * @param windowMs - Window length in milliseconds.
 * @returns Limiter instance.
 */
export function createRateLimiter(
  maxRequests: number = RATE_LIMIT_MAX_REQUESTS,
  windowMs: number = RATE_LIMIT_WINDOW_MS,
): RateLimiter {
  const hitsByClient = new Map<string, number[]>();
  const options: RateLimitOptions = { maxRequests, windowMs };

  return {
    check(key: string, now: number = Date.now()): RateLimitDecision {
      const decision = recordHit(hitsByClient, key, options, now);

      if (decision.allowed) {
        pruneStaleClients(hitsByClient, now - windowMs);
      }

      return decision;
    },
  };
}
