import { readClientIp } from './clientIp.js';
import { RateLimitError } from './httpErrors.js';
import type { ApiRequestLike, ApiResponseLike } from './httpTypes.js';
import { createRateLimiter, type RateLimiter } from './rateLimit.js';
import { readGeminiConfig, requestModelAnswer, type GeminiDependencies } from './geminiClient.js';
import { sendError, sendJson } from './respond.js';
import { validateRequest } from './validateRequest.js';

/** Collaborators the handler needs; every one can be replaced in tests. */
export interface HandlerDependencies {
  /** Rate limiter instance, shared across invocations of this function. */
  readonly limiter?: RateLimiter;
  /** Upstream model settings. */
  readonly gemini?: GeminiDependencies;
}

/** Signature of the exported serverless handler. */
export type EvaluationHandler = (req: ApiRequestLike, res: ApiResponseLike) => Promise<void>;

/**
 * Runs the request through the rate limiter and throws when it is over budget.
 *
 * @param limiter - Limiter to consult.
 * @param req - Incoming request.
 */
function enforceRateLimit(limiter: RateLimiter, req: ApiRequestLike): void {
  const decision = limiter.check(readClientIp(req));

  if (!decision.allowed) {
    throw new RateLimitError(decision.retryAfterSeconds);
  }
}

/**
 * Creates the `/api/evaluate` handler.
 *
 * @param deps - Optional collaborators, injected by tests.
 * @returns Platform-agnostic request handler.
 */
export function createHandler(deps: HandlerDependencies = {}): EvaluationHandler {
  const limiter = deps.limiter ?? createRateLimiter();

  return async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Use POST to evaluate a chart task.' }, { Allow: 'POST' });
      return;
    }

    try {
      enforceRateLimit(limiter, req);

      const payload = validateRequest(req.body);
      const config = readGeminiConfig(process.env);
      const modelAnswer = await requestModelAnswer(payload, config, deps.gemini ?? {});

      sendJson(res, 200, { modelAnswer, model: config.model });
    } catch (error: unknown) {
      sendError(res, error);
    }
  };
}
