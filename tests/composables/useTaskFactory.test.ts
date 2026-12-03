import { describe, expect, it } from 'vitest';

import { useTaskFactory } from '../../src/composables/useTaskFactory';

describe('useTaskFactory', () => {
  it('starts from the default difficulty and seed', () => {
    const factory = useTaskFactory();

    expect(factory.difficulty.value).toBe('easy');
    expect(factory.seedInput.value).toBe('2024');
    expect(factory.startSeed.value).toBe(2024);
    expect(factory.task.value).toBeNull();
    expect(factory.dataset.value).toEqual([]);
  });

  it('generates a task and records it once in the session dataset', () => {
    const factory = useTaskFactory();

    factory.generateTask();

    expect(factory.task.value).not.toBeNull();
    expect(factory.isGenerating.value).toBe(false);
    expect(factory.announcement.value).toContain('generated');
    expect(factory.dataset.value).toHaveLength(1);

    factory.generateTask();

    expect(factory.dataset.value).toHaveLength(1);
  });

  it('applies a valid difficulty and ignores an unknown one', () => {
    const factory = useTaskFactory();

    factory.setDifficulty('hard');

    expect(factory.difficulty.value).toBe('hard');

    factory.setDifficulty('impossible');

    expect(factory.difficulty.value).toBe('hard');
  });

  it('validates an empty seed and refuses to generate', () => {
    const factory = useTaskFactory();

    factory.setSeedInput('   ');
    factory.generateTask();

    expect(factory.seedError.value).toBe('Enter a whole number to use as a seed.');
    expect(factory.task.value).toBeNull();
    expect(factory.announcement.value).toContain('Task not generated');
  });

  it('validates a non-integer seed and falls back to the default batch seed', () => {
    const factory = useTaskFactory();

    factory.setSeedInput('12.5');

    expect(factory.seedError.value).toBe('Seed must be a whole number, for example 2024.');
    expect(factory.startSeed.value).toBe(2024);
  });

  it('rejects a seed outside the safe integer range', () => {
    const factory = useTaskFactory();

    factory.setSeedInput('99999999999999999999');

    expect(factory.seedError.value).toContain('Seed must be between');
    expect(factory.startSeed.value).toBe(2024);
  });

  it('accepts a negative seed and exposes it to batches', () => {
    const factory = useTaskFactory();

    factory.setSeedInput(' -12 ');

    expect(factory.seedError.value).toBeNull();
    expect(factory.startSeed.value).toBe(-12);
  });

  it('toggles the answer and hides it again for a new task', () => {
    const factory = useTaskFactory();

    factory.generateTask();
    factory.revealAnswer();

    expect(factory.isAnswerRevealed.value).toBe(true);

    factory.setSeedInput('77');
    factory.generateTask();

    expect(factory.isAnswerRevealed.value).toBe(false);
  });
});
