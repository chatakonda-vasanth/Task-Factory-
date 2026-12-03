import { describe, expect, it } from 'vitest';
import { generateChartData } from '../../src/engine/chartData';
import { InvalidInputError } from '../../src/engine/errors';
import { generateQuestion } from '../../src/engine/questions';
import { createSeededRandom } from '../../src/engine/random';
import type { ChartSpec, Difficulty, Question, QuestionKind } from '../../src/engine/types';

const SEED_SAMPLE_SIZE = 40;
const EXPECTED_KINDS: Readonly<Record<Difficulty, readonly QuestionKind[]>> = {
  easy: ['smallest', 'tallest'],
  medium: ['difference', 'smallest', 'tallest'],
  hard: ['difference', 'smallest', 'sum', 'tallest'],
};

const collectKinds = (difficulty: Difficulty): QuestionKind[] => {
  const kinds = new Set<QuestionKind>();

  for (let seed = 1; seed <= SEED_SAMPLE_SIZE; seed += 1) {
    const chart = generateChartData(createSeededRandom(seed), difficulty);
    const question = generateQuestion(createSeededRandom(seed), chart, difficulty);
    kinds.add(question.kind);
  }

  return [...kinds].sort();
};

const findDifferenceQuestion = (
  difficulty: Difficulty,
): { chart: ChartSpec; question: Question } => {
  for (let seed = 1; seed <= SEED_SAMPLE_SIZE; seed += 1) {
    const chart = generateChartData(createSeededRandom(seed), difficulty);
    const question = generateQuestion(createSeededRandom(seed), chart, difficulty);

    if (question.kind === 'difference') {
      return { chart, question };
    }
  }

  throw new Error('Expected to find a difference question.');
};

const singleBarChart: ChartSpec = {
  title: 'One bar',
  description: 'A chart with a single bar.',
  points: [{ label: 'North', value: 10 }],
  unitLabel: 'units',
  width: 720,
  height: 420,
};

describe('generateQuestion', () => {
  it('only uses the question kinds allowed for each difficulty', () => {
    expect(collectKinds('easy')).toEqual(EXPECTED_KINDS.easy);
    expect(collectKinds('medium')).toEqual(EXPECTED_KINDS.medium);
    expect(collectKinds('hard')).toEqual(EXPECTED_KINDS.hard);
  });

  it('references two distinct existing bars for difference questions', () => {
    const { chart, question } = findDifferenceQuestion('medium');

    expect(question.bars).toHaveLength(2);
    expect(question.bars[0]?.label).not.toBe(question.bars[1]?.label);
    for (const bar of question.bars) {
      expect(chart.points).toContainEqual(bar);
      expect(question.prompt).toContain(bar.label);
    }
  });

  it('references every chart bar for chart-wide questions', () => {
    const chart = generateChartData(createSeededRandom(3), 'easy');

    for (let seed = 1; seed <= SEED_SAMPLE_SIZE; seed += 1) {
      const question = generateQuestion(createSeededRandom(seed), chart, 'easy');

      if (question.kind === 'tallest' || question.kind === 'smallest') {
        expect(question.bars).toHaveLength(chart.points.length);
      }
    }
  });

  it('carries the chart unit and a non-empty prompt', () => {
    const chart = generateChartData(createSeededRandom(4), 'hard');
    const question = generateQuestion(createSeededRandom(4), chart, 'hard');

    expect(question.unitLabel).toBe(chart.unitLabel);
    expect(question.prompt).toContain(chart.unitLabel);
    expect(question.prompt.endsWith('?')).toBe(true);
  });

  it('is deterministic for the same seed and chart', () => {
    const chart = generateChartData(createSeededRandom(9), 'medium');
    const first = generateQuestion(createSeededRandom(10), chart, 'medium');
    const second = generateQuestion(createSeededRandom(10), chart, 'medium');

    expect(first).toEqual(second);
  });

  it('throws when the chart has fewer than two bars', () => {
    expect(() => generateQuestion(createSeededRandom(1), singleBarChart, 'easy')).toThrow(
      InvalidInputError,
    );
  });

  it('throws for an unsupported difficulty', () => {
    const chart = generateChartData(createSeededRandom(1), 'easy');
    const difficulty = 'extreme' as unknown as Difficulty;

    expect(() => generateQuestion(createSeededRandom(1), chart, difficulty)).toThrow(
      InvalidInputError,
    );
  });
});
