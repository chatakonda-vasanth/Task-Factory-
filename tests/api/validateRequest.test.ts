import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../api/_lib/httpErrors';
import { MAX_QUESTION_CHARS, validateRequest } from '../../api/_lib/validateRequest';

/** Smallest valid PNG: one 1x1 transparent pixel. */
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const validBody = { imageBase64: PNG_BASE64, questionText: 'Which bar is tallest?' };

/**
 * Runs the validator and returns the thrown validation message.
 *
 * @param body - Payload to validate.
 * @returns Message of the raised {@link ValidationError}.
 */
function messageFor(body: unknown): string {
  try {
    validateRequest(body);
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return error.message;
    }

    throw error;
  }

  throw new Error('Expected validateRequest to reject the body.');
}

describe('validateRequest', () => {
  it('accepts a PNG payload and trims the question', () => {
    expect(validateRequest({ ...validBody, questionText: '  Which bar is tallest?  ' })).toEqual({
      imageBase64: PNG_BASE64,
      questionText: 'Which bar is tallest?',
    });
  });

  it('rejects a body that is not an object', () => {
    expect(messageFor('imageBase64=abc')).toBe('The request body must be a JSON object.');
  });

  it('rejects unknown fields', () => {
    expect(messageFor({ ...validBody, model: 'gemini-pro' })).toBe(
      'The request body contains unknown fields.',
    );
  });

  it('rejects an image larger than 1 MB', () => {
    const oversized = 'A'.repeat(1_400_000);

    expect(messageFor({ ...validBody, imageBase64: oversized })).toBe(
      'The chart image must be 1 MB or smaller.',
    );
  });

  it('rejects base64 that is not a PNG', () => {
    const jpegLike = Buffer.from('this is not a png file').toString('base64');

    expect(messageFor({ ...validBody, imageBase64: jpegLike })).toBe(
      'The chart image must be a PNG.',
    );
  });

  it('rejects a data URI prefix', () => {
    expect(messageFor({ ...validBody, imageBase64: `data:image/png;base64,${PNG_BASE64}` })).toBe(
      'imageBase64 must be base64 PNG data without a data URI prefix.',
    );
  });

  it('rejects wrong types and missing fields', () => {
    expect(messageFor({ imageBase64: 42, questionText: 'Which bar is tallest?' })).toBe(
      'imageBase64 must be a base64 string.',
    );
    expect(messageFor({ imageBase64: PNG_BASE64 })).toBe('questionText must be a string.');
  });

  it('rejects an empty or overlong question', () => {
    expect(messageFor({ ...validBody, questionText: '   ' })).toBe('questionText is required.');
    expect(messageFor({ ...validBody, questionText: 'a'.repeat(MAX_QUESTION_CHARS + 1) })).toBe(
      'questionText must be 300 characters or fewer.',
    );
  });
});
