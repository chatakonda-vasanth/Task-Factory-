/**
 * Structural views of the request and response objects Vercel passes to a
 * Node serverless function. Declaring them locally keeps the API free of a
 * runtime dependency on `@vercel/node` while staying testable.
 */

/** Incoming HTTP request as seen by the evaluation handler. */
export interface ApiRequestLike {
  /** HTTP method of the request, e.g. `POST`. */
  readonly method?: string | undefined;
  /** Request headers, lower-cased by the platform. */
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  /** Parsed JSON body, or `undefined` when the client sent none. */
  readonly body?: unknown;
  /** Socket metadata used as a fallback source of the client IP. */
  readonly socket?: { readonly remoteAddress?: string | undefined } | undefined;
}

/** Response object the handler writes to. */
export interface ApiResponseLike {
  /** Sets the status code and returns the response for chaining. */
  setHeader: (name: string, value: string) => unknown;
  /** Sets the status code and returns the response for chaining. */
  status: (code: number) => ApiResponseLike;
  /** Serialises a JSON body. */
  json: (body: unknown) => unknown;
}
