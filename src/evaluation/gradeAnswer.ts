/** Largest distance between the model answer and the verified answer that still counts as correct. */
export const ANSWER_TOLERANCE = 0.01;

/** Outcome of grading one model answer. */
export interface GradeResult {
  /** Whether the model answer matched the verified answer. */
  readonly correct: boolean;
  /** Verified answer produced by the engine. */
  readonly expected: number;
  /** Numeric model answer, or `null` when it was not a usable number. */
  readonly actual: number | null;
}

/** Input accepted by {@link gradeAnswer}. */
export interface GradeInput {
  /** Verified answer from the task package. */
  readonly expected: number;
  /** Answer returned by the model, which may be anything. */
  readonly actual: unknown;
}

/**
 * Narrows an arbitrary value to a finite number.
 *
 * @param value - Value returned by the model.
 * @returns The number, or `null` for non-numeric, NaN and infinite values.
 */
function toFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  return value;
}

/**
 * Compares the model answer with the verified answer.
 *
 * The comparison is pure: equal values pass, and any difference within
 * {@link ANSWER_TOLERANCE} passes so rounding in the model is not punished.
 *
 * @param input - Verified answer and the answer returned by the model.
 * @returns Grade with both answers for display.
 */
export function gradeAnswer(input: GradeInput): GradeResult {
  const actual = toFiniteNumber(input.actual);

  if (actual === null) {
    return { correct: false, expected: input.expected, actual: null };
  }

  return {
    correct: Math.abs(actual - input.expected) <= ANSWER_TOLERANCE,
    expected: input.expected,
    actual,
  };
}

/**
 * Renders a graded or missing answer for display and announcements.
 *
 * @param value - Numeric answer, or `null`.
 * @returns Readable answer text.
 */
export function formatGradeValue(value: number | null): string {
  return value === null ? 'not a number' : String(value);
}
