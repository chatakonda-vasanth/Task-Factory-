import { describe, expect, it } from 'vitest';

import {
  accuracyByDifficulty,
  accuracyByQuestionKind,
  formatAccuracy,
  summarizeRuns,
} from '../../src/stats/accuracy';
import { makeRun } from '../helpers/runs';

describe('summarizeRuns', () => {
  it('reports zeroes for an empty history', () => {
    expect(summarizeRuns([])).toEqual({ total: 0, correct: 0, accuracy: 0 });
  });

  it('reports full accuracy when every run is correct', () => {
    const runs = [makeRun({ id: 'a' }), makeRun({ id: 'b' })];

    expect(summarizeRuns(runs)).toEqual({ total: 2, correct: 2, accuracy: 1 });
  });

  it('mixes correct and incorrect runs', () => {
    const runs = [
      makeRun({ id: 'a', correct: true }),
      makeRun({ id: 'b', correct: false, modelAnswer: null }),
      makeRun({ id: 'c', correct: false, modelAnswer: 12 }),
      makeRun({ id: 'd', correct: true }),
    ];

    const summary = summarizeRuns(runs);

    expect(summary.total).toBe(4);
    expect(summary.correct).toBe(2);
    expect(summary.accuracy).toBe(0.5);
  });
});

describe('accuracyByDifficulty', () => {
  it('keeps every difficulty, including empty ones', () => {
    const groups = accuracyByDifficulty([makeRun({ difficulty: 'easy', correct: true })]);

    expect(groups.map((group) => group.key)).toEqual(['easy', 'medium', 'hard']);
    expect(groups[0]).toMatchObject({ label: 'Easy', total: 1, correct: 1, accuracy: 1 });
    expect(groups[1]).toMatchObject({ total: 0, correct: 0, accuracy: 0 });
  });

  it('groups and scores mixed runs', () => {
    const runs = [
      makeRun({ id: 'a', difficulty: 'medium', correct: true }),
      makeRun({ id: 'b', difficulty: 'medium', correct: false }),
      makeRun({ id: 'c', difficulty: 'hard', correct: true }),
    ];

    const groups = accuracyByDifficulty(runs);

    expect(groups[1]).toMatchObject({ key: 'medium', total: 2, correct: 1, accuracy: 0.5 });
    expect(groups[2]).toMatchObject({ key: 'hard', total: 1, correct: 1, accuracy: 1 });
  });
});

describe('accuracyByQuestionKind', () => {
  it('groups runs by question kind in display order', () => {
    const runs = [
      makeRun({ id: 'a', questionKind: 'sum', correct: false, modelAnswer: 1 }),
      makeRun({ id: 'b', questionKind: 'sum', correct: true }),
      makeRun({ id: 'c', questionKind: 'tallest', correct: true }),
    ];

    const groups = accuracyByQuestionKind(runs);

    expect(groups.map((group) => group.label)).toEqual([
      'Tallest bar',
      'Smallest bar',
      'Difference',
      'Total',
    ]);
    expect(groups[3]).toMatchObject({ key: 'sum', total: 2, correct: 1, accuracy: 0.5 });
    expect(groups[0]).toMatchObject({ key: 'tallest', total: 1, correct: 1 });
  });
});

describe('formatAccuracy', () => {
  it('renders whole percentages', () => {
    expect(formatAccuracy(0)).toBe('0%');
    expect(formatAccuracy(1)).toBe('100%');
    expect(formatAccuracy(2 / 3)).toBe('67%');
  });
});
