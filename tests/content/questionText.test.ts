import { describe, expect, it } from 'vitest';

import { createTaskPackage, DIFFICULTIES } from '../../src/engine';

const SEEDS = Array.from({ length: 60 }, (_unused, index) => index);

describe('question text', () => {
  it.each(DIFFICULTIES)('never contains a bar value for any %s task', (difficulty) => {
    const leaks: string[] = [];

    for (const seed of SEEDS) {
      const task = createTaskPackage({ difficulty, seed });
      const prompt = task.question.prompt;

      for (const point of task.chart.points) {
        const pattern = new RegExp(`(^|\\D)${String(point.value)}(\\D|$)`);

        if (pattern.test(prompt)) {
          leaks.push(`seed ${String(seed)} leaks ${String(point.value)}: ${prompt}`);
        }
      }
    }

    expect(leaks).toEqual([]);
  });

  it.each(DIFFICULTIES)('contains no digits at all for %s tasks', (difficulty) => {
    for (const seed of SEEDS) {
      const task = createTaskPackage({ difficulty, seed });

      expect(task.question.prompt).not.toMatch(/\d/);
    }
  });

  it('keeps the values in the chart data, where only the image shows them', () => {
    const task = createTaskPackage({ difficulty: 'hard', seed: 3 });

    expect(task.chart.points.length).toBeGreaterThan(0);
    expect(task.image).toContain('<svg');
    expect(task.chart.description).toContain(String(task.chart.points[0]?.value));
  });
});
