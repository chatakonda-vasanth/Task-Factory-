import { describe, expect, it } from 'vitest';

import { formatGradeValue, gradeAnswer } from '../../src/evaluation/gradeAnswer';

describe('gradeAnswer', () => {
  it('marks an exact match as correct', () => {
    const grade = gradeAnswer({ expected: 42, actual: 42 });

    expect(grade).toEqual({ correct: true, expected: 42, actual: 42 });
  });

  it('accepts differences inside the tolerance and rejects larger ones', () => {
    expect(gradeAnswer({ expected: 42, actual: 42.009 }).correct).toBe(true);
    expect(gradeAnswer({ expected: 42, actual: 41.99 }).correct).toBe(true);
    expect(gradeAnswer({ expected: 42, actual: 42.02 }).correct).toBe(false);
    expect(gradeAnswer({ expected: 42, actual: 41.5 }).correct).toBe(false);
  });

  it('treats NaN as a wrong answer without inventing a value', () => {
    const grade = gradeAnswer({ expected: 42, actual: Number.NaN });

    expect(grade.correct).toBe(false);
    expect(grade.actual).toBeNull();
  });

  it('treats non-numeric answers as wrong', () => {
    for (const actual of ['42', null, undefined, { value: 42 }, true, Number.POSITIVE_INFINITY]) {
      const grade = gradeAnswer({ expected: 42, actual });

      expect(grade.correct).toBe(false);
      expect(grade.actual).toBeNull();
      expect(grade.expected).toBe(42);
    }
  });

  it('formats missing and present answers for display', () => {
    expect(formatGradeValue(null)).toBe('not a number');
    expect(formatGradeValue(12.5)).toBe('12.5');
  });
});
