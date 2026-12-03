import { describe, expect, it } from 'vitest';
import { computeAnswer } from '../../src/engine/answers';
import { InvalidQuestionError } from '../../src/engine/errors';
import type { DataPoint, Question, QuestionKind } from '../../src/engine/types';

const BARS: readonly DataPoint[] = [
  { label: 'North', value: 40 },
  { label: 'South', value: 75 },
  { label: 'East', value: 55 },
];

const makeQuestion = (
  kind: QuestionKind,
  bars: readonly DataPoint[] = BARS,
  unitLabel = 'units',
): Question => ({
  kind,
  prompt: 'Test prompt?',
  bars,
  unitLabel,
});

describe('computeAnswer', () => {
  it('answers the tallest question with the maximum value', () => {
    const answer = computeAnswer(makeQuestion('tallest'));

    expect(answer.value).toBe(75);
    expect(answer.unitLabel).toBe('units');
    expect(answer.text).toContain('South');
    expect(answer.text).toContain('75 units');
    expect(answer.reasoning).toContain('highest');
  });

  it('answers the smallest question with the minimum value', () => {
    const answer = computeAnswer(makeQuestion('smallest'));

    expect(answer.value).toBe(40);
    expect(answer.text).toContain('North');
    expect(answer.reasoning).toContain('lowest');
  });

  it('answers the difference question with the absolute gap', () => {
    const answer = computeAnswer(
      makeQuestion('difference', [
        { label: 'South', value: 75 },
        { label: 'North', value: 40 },
      ]),
    );

    expect(answer.value).toBe(35);
    expect(answer.text).toBe('35 units');
    expect(answer.reasoning).toContain('South');
    expect(answer.reasoning).toContain('North');
  });

  it('answers in either bar order for difference questions', () => {
    const reversed = computeAnswer(
      makeQuestion('difference', [
        { label: 'North', value: 40 },
        { label: 'South', value: 75 },
      ]),
    );

    expect(reversed.value).toBe(35);
  });

  it('answers the sum question with the total of all bars', () => {
    const answer = computeAnswer(makeQuestion('sum'));

    expect(answer.value).toBe(170);
    expect(answer.text).toBe('170 units');
    expect(answer.reasoning).toContain('40 + 75 + 55');
  });

  it('handles a single bar for extreme questions', () => {
    const bars = [{ label: 'Only', value: 12 }];

    expect(computeAnswer(makeQuestion('tallest', bars)).value).toBe(12);
    expect(computeAnswer(makeQuestion('smallest', bars)).value).toBe(12);
    expect(computeAnswer(makeQuestion('sum', bars)).value).toBe(12);
  });

  it('handles a difference of zero', () => {
    const bars = [
      { label: 'Tie A', value: 20 },
      { label: 'Tie B', value: 20 },
    ];

    expect(computeAnswer(makeQuestion('difference', bars)).value).toBe(0);
  });

  it('ignores bars the question does not reference', () => {
    const answer = computeAnswer(
      makeQuestion('sum', [
        { label: 'Alpha', value: 5 },
        { label: 'Beta', value: 6 },
      ]),
    );

    expect(answer.value).toBe(11);
  });

  it('throws when the question has no bars', () => {
    expect(() => computeAnswer(makeQuestion('sum', []))).toThrow(InvalidQuestionError);
  });

  it('throws when a difference question does not have exactly two bars', () => {
    expect(() => computeAnswer(makeQuestion('difference', BARS))).toThrow(InvalidQuestionError);
    expect(() =>
      computeAnswer(makeQuestion('difference', [{ label: 'North', value: 40 }])),
    ).toThrow(InvalidQuestionError);
  });

  it('throws for negative or non-finite bar values', () => {
    expect(() => computeAnswer(makeQuestion('sum', [{ label: 'North', value: -5 }]))).toThrow(
      InvalidQuestionError,
    );
    expect(() =>
      computeAnswer(makeQuestion('sum', [{ label: 'North', value: Number.NaN }])),
    ).toThrow(InvalidQuestionError);
  });

  it('throws for an empty unit label', () => {
    expect(() => computeAnswer(makeQuestion('tallest', BARS, ' '))).toThrow(InvalidQuestionError);
  });
});
