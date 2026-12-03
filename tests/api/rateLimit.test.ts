// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRateLimiter, RATE_LIMIT_MAX_REQUESTS } from '../../api/_lib/rateLimit';

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows ten requests and blocks the eleventh', () => {
    const limiter = createRateLimiter();
    const decisions = Array.from({ length: RATE_LIMIT_MAX_REQUESTS }, () =>
      limiter.check('203.0.113.7'),
    );

    expect(decisions.every((decision) => decision.allowed)).toBe(true);
    expect(decisions.some((decision) => decision.retryAfterSeconds > 0)).toBe(false);

    const blocked = limiter.check('203.0.113.7');

    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it('resets after a minute', () => {
    const limiter = createRateLimiter();

    for (let index = 0; index < RATE_LIMIT_MAX_REQUESTS; index += 1) {
      expect(limiter.check('203.0.113.7').allowed).toBe(true);
    }

    expect(limiter.check('203.0.113.7').allowed).toBe(false);

    vi.advanceTimersByTime(60_001);

    expect(limiter.check('203.0.113.7').allowed).toBe(true);
  });

  it('keeps separate budgets per client', () => {
    const limiter = createRateLimiter(2, 60_000);

    expect(limiter.check('client-a').allowed).toBe(true);
    expect(limiter.check('client-a').allowed).toBe(true);
    expect(limiter.check('client-a').allowed).toBe(false);
    expect(limiter.check('client-b').allowed).toBe(true);
  });

  it('reports the remaining wait time from the oldest hit', () => {
    const limiter = createRateLimiter(1, 60_000);

    limiter.check('client');
    vi.advanceTimersByTime(45_000);

    expect(limiter.check('client').retryAfterSeconds).toBe(15);
  });
});
