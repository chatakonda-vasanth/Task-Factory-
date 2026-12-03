import { z } from 'zod';

import { ValidationError } from './httpErrors.js';

/** Largest chart image the API accepts, in decoded bytes. */
export const MAX_IMAGE_BYTES = 1_000_000;
/** Longest question the API accepts, in characters. */
export const MAX_QUESTION_CHARS = 300;

/** Standard base64 alphabet with optional padding and no data URI prefix. */
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
/** Base64 length that decodes to {@link MAX_IMAGE_BYTES} bytes at most. */
const MAX_BASE64_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
/** Magic bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const requestSchema = z.strictObject({
  imageBase64: z
    .string('imageBase64 must be a base64 string.')
    .min(1, 'imageBase64 is required.')
    .max(MAX_BASE64_LENGTH, 'The chart image must be 1 MB or smaller.')
    .regex(BASE64_PATTERN, 'imageBase64 must be base64 PNG data without a data URI prefix.'),
  questionText: z
    .string('questionText must be a string.')
    .trim()
    .min(1, 'questionText is required.')
    .max(MAX_QUESTION_CHARS, 'questionText must be 300 characters or fewer.'),
});

/** Validated payload forwarded to the model. */
export interface EvaluationPayload {
  /** PNG image encoded as base64 without a data URI prefix. */
  readonly imageBase64: string;
  /** Question shown to the model. */
  readonly questionText: string;
}

/**
 * Throws a {@link ValidationError} when the decoded image is not a PNG or is
 * larger than the configured limit.
 *
 * @param imageBase64 - Base64 string that already passed the schema.
 */
function assertPngImage(imageBase64: string): void {
  const bytes = Buffer.from(imageBase64, 'base64');

  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ValidationError('The chart image must be 1 MB or smaller.');
  }

  const hasSignature = PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);

  if (!hasSignature) {
    throw new ValidationError('The chart image must be a PNG.');
  }
}

/** Message used when the client sends fields the contract does not define. */
const UNKNOWN_FIELDS_MESSAGE = 'The request body contains unknown fields.';

/**
 * Picks the message of the first schema issue.
 *
 * @param error - Validation error reported by the schema.
 * @returns Safe explanation of the offending field.
 */
function firstIssueMessage(error: z.ZodError): string {
  const issue = error.issues[0];

  if (issue === undefined) {
    return 'The request body is invalid.';
  }

  return issue.code === 'unrecognized_keys' ? UNKNOWN_FIELDS_MESSAGE : issue.message;
}

/**
 * Validates the request body of the evaluation endpoint.
 *
 * Unknown fields are rejected so a client cannot smuggle extra parameters into
 * the upstream prompt.
 *
 * @param body - Raw parsed request body.
 * @returns Validated payload.
 * @throws {ValidationError} When the body violates the contract.
 */
export function validateRequest(body: unknown): EvaluationPayload {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ValidationError('The request body must be a JSON object.');
  }

  const result = requestSchema.safeParse(body);

  if (!result.success) {
    throw new ValidationError(firstIssueMessage(result.error));
  }

  assertPngImage(result.data.imageBase64);

  return result.data;
}
