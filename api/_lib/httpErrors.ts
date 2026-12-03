/**
 * Typed errors for the evaluation API.
 *
 * Every error carries the status code and a message that is safe to return to
 * the browser. Upstream details, request payloads and the API key never leave
 * the server.
 */

/** JSON body returned for every failed evaluation request. */
export interface ErrorBody {
  /** Short, user-facing explanation. */
  readonly error: string;
}

/** Everything needed to write a failed response. */
export interface HttpErrorResponse {
  /** HTTP status code. */
  readonly status: number;
  /** Safe JSON body. */
  readonly body: ErrorBody;
  /** Value for the `Retry-After` header, or `null` when it is not needed. */
  readonly retryAfterSeconds: number | null;
}

/** Base class for errors that map onto a safe HTTP response. */
export class HttpError extends Error {
  /** HTTP status code to answer with. */
  readonly status: number;
  /** Seconds the client should wait before retrying, if relevant. */
  readonly retryAfterSeconds: number | null;

  /**
   * @param status - HTTP status code.
   * @param message - Safe message returned to the client.
   * @param retryAfterSeconds - Optional `Retry-After` value in seconds.
   */
  constructor(status: number, message: string, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** The request body did not match the documented contract. */
export class ValidationError extends HttpError {
  /**
   * @param message - Safe explanation of the offending field.
   */
  constructor(message: string) {
    super(400, message);
    this.name = 'ValidationError';
  }
}

/** The caller exceeded the per-IP request budget. */
export class RateLimitError extends HttpError {
  /**
   * @param retryAfterSeconds - Seconds until the oldest request leaves the window.
   */
  constructor(retryAfterSeconds: number) {
    super(429, 'Too many evaluation requests. Wait a moment and try again.', retryAfterSeconds);
    this.name = 'RateLimitError';
  }
}

/** The server is missing the configuration needed to reach the model. */
export class ConfigurationError extends HttpError {
  constructor() {
    super(500, 'The evaluation service is not configured. Ask the operator to set GEMINI_API_KEY.');
    this.name = 'ConfigurationError';
  }
}

/** The model service answered with an error or an unusable payload. */
export class UpstreamError extends HttpError {
  /**
   * @param message - Safe description of the upstream failure.
   */
  constructor(message: string) {
    super(502, message);
    this.name = 'UpstreamError';
  }
}

/** The model service did not answer within the request budget. */
export class UpstreamTimeoutError extends HttpError {
  constructor() {
    super(504, 'The model took too long to answer. Try again.');
    this.name = 'UpstreamTimeoutError';
  }
}

const FALLBACK_MESSAGE = 'The evaluation request could not be completed. Try again.';

/**
 * Maps any thrown value onto a status code, a safe body and a retry hint.
 *
 * Unknown errors collapse to a generic 500 so internal details stay server-side.
 *
 * @param error - Value caught by the handler.
 * @returns Safe response description.
 */
export function toHttpErrorResponse(error: unknown): HttpErrorResponse {
  if (error instanceof HttpError) {
    return {
      status: error.status,
      body: { error: error.message },
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }

  return { status: 500, body: { error: FALLBACK_MESSAGE }, retryAfterSeconds: null };
}
