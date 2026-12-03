import { describe, expect, it } from 'vitest';
import { computeAnswer } from '../../src/engine/answers';
import { InvalidInputError } from '../../src/engine/errors';
import { createTaskPackage } from '../../src/engine/taskFactory';
import { DIFFICULTIES, type Difficulty } from '../../src/engine/types';

const SEED_SAMPLE_SIZE = 12;

describe('createTaskPackage', () => {
  it('is fully deterministic for the same difficulty and seed', () => {
    const first = createTaskPackage({ difficulty: 'hard', seed: 2024 });
    const second = createTaskPackage({ difficulty: 'hard', seed: 2024 });

    expect(first).toEqual(second);
  });

  it('produces different packages for different seeds', () => {
    const packages = Array.from({ length: SEED_SAMPLE_SIZE }, (_unused, index) =>
      createTaskPackage({ difficulty: 'medium', seed: index + 1 }),
    );
    const uniqueImages = new Set(packages.map((task) => task.image));
    const uniqueIds = new Set(packages.map((task) => task.id));

    expect(uniqueImages.size).toBeGreaterThan(1);
    expect(uniqueIds.size).toBe(packages.length);
  });

  it.each(DIFFICULTIES)('fills every field for %s tasks', (difficulty) => {
    const task = createTaskPackage({ difficulty, seed: 17 });

    expect(task.difficulty).toBe(difficulty);
    expect(task.seed).toBe(17);
    expect(task.id).toContain(difficulty);
    expect(task.id).toContain('17');
    expect(task.image.startsWith('<svg')).toBe(true);
    expect(task.image.endsWith('</svg>')).toBe(true);
    expect(task.chart.points.length).toBeGreaterThanOrEqual(3);
    expect(task.question.bars.length).toBeGreaterThan(0);
    expect(task.question.prompt.endsWith('?')).toBe(true);
    expect(task.answer.value).toBeGreaterThanOrEqual(0);
  });

  it('derives the answer from the same data as the question', () => {
    for (let seed = 1; seed <= SEED_SAMPLE_SIZE; seed += 1) {
      const task = createTaskPackage({ difficulty: 'hard', seed });

      expect(task.answer).toEqual(computeAnswer(task.question));
    }
  });

  it('embeds the chart title and description in the image', () => {
    const task = createTaskPackage({ difficulty: 'easy', seed: 5 });

    expect(task.image).toContain(task.chart.title);
    expect(task.image).toContain('role="img"');
  });

  it('throws for an unsupported difficulty', () => {
    const difficulty = 'extreme' as unknown as Difficulty;

    expect(() => createTaskPackage({ difficulty, seed: 1 })).toThrow(InvalidInputError);
  });

  it('throws for an invalid seed', () => {
    expect(() => createTaskPackage({ difficulty: 'easy', seed: Number.NaN })).toThrow(
      InvalidInputError,
    );
    expect(() => createTaskPackage({ difficulty: 'easy', seed: 2.5 })).toThrow(InvalidInputError);
  });
});
