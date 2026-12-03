import type { RunRecord } from '../../src/storage/runRepository';

/**
 * Builds a saved run with sensible defaults.
 *
 * @param overrides - Fields to override.
 * @returns Complete run record.
 */
export function makeRun(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    id: 'run-default',
    createdAt: '2026-01-01T00:00:00.000Z',
    seed: 2024,
    difficulty: 'easy',
    questionKind: 'tallest',
    expectedAnswer: 80,
    modelAnswer: 80,
    correct: true,
    model: 'gemini-test',
    ...overrides,
  };
}
