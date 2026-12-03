import { describe, expect, it } from 'vitest';
import { InvalidInputError } from '../../src/engine/errors';
import { createSeededRandom } from '../../src/engine/random';

const SEQUENCE_LENGTH = 12;

describe('createSeededRandom', () => {
  it('produces the same sequence for the same seed', () => {
    const first = createSeededRandom(1234);
    const second = createSeededRandom(1234);
    const firstSequence = Array.from({ length: SEQUENCE_LENGTH }, () => first.nextFloat());
    const secondSequence = Array.from({ length: SEQUENCE_LENGTH }, () => second.nextFloat());

    expect(firstSequence).toEqual(secondSequence);
  });

  it('produces different sequences for different seeds', () => {
    const first = createSeededRandom(1);
    const second = createSeededRandom(2);
    const firstSequence = Array.from({ length: SEQUENCE_LENGTH }, () => first.nextFloat());
    const secondSequence = Array.from({ length: SEQUENCE_LENGTH }, () => second.nextFloat());

    expect(firstSequence).not.toEqual(secondSequence);
  });

  it('exposes the seed it was created with', () => {
    expect(createSeededRandom(42).seed).toBe(42);
  });

  it('keeps nextFloat within the interval [0, 1)', () => {
    const random = createSeededRandom(99);
    const values = Array.from({ length: 500 }, () => random.nextFloat());

    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('keeps nextInt within the inclusive bounds and returns integers', () => {
    const random = createSeededRandom(7);

    for (let index = 0; index < 200; index += 1) {
      const value = random.nextInt(3, 9);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(9);
    }
  });

  it('supports a single-value range', () => {
    expect(createSeededRandom(5).nextInt(4, 4)).toBe(4);
  });

  it('returns a deterministic picked element', () => {
    const items = ['a', 'b', 'c', 'd'] as const;
    const first = createSeededRandom(11).pick(items);
    const second = createSeededRandom(11).pick(items);

    expect(first).toBe(second);
    expect(items).toContain(first);
  });

  it('throws when picking from an empty list', () => {
    expect(() => createSeededRandom(1).pick([])).toThrow(InvalidInputError);
  });

  it('shuffles without mutating the input', () => {
    const items = ['a', 'b', 'c', 'd'];
    const shuffled = createSeededRandom(5).shuffle(items);

    expect(items).toEqual(['a', 'b', 'c', 'd']);
    expect(shuffled).toHaveLength(items.length);
    expect([...shuffled].sort()).toEqual([...items].sort());
  });

  it('shuffles deterministically for the same seed', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const first = createSeededRandom(321).shuffle(items);
    const second = createSeededRandom(321).shuffle(items);

    expect(first).toEqual(second);
  });

  it('rejects a non-integer seed', () => {
    expect(() => createSeededRandom(1.5)).toThrow(InvalidInputError);
  });

  it('rejects a non-finite seed', () => {
    expect(() => createSeededRandom(Number.NaN)).toThrow(InvalidInputError);
    expect(() => createSeededRandom(Number.POSITIVE_INFINITY)).toThrow(InvalidInputError);
  });

  it('rejects an inverted integer range', () => {
    expect(() => createSeededRandom(1).nextInt(10, 2)).toThrow(InvalidInputError);
  });

  it('rejects a non-integer range bound', () => {
    expect(() => createSeededRandom(1).nextInt(0, 2.5)).toThrow(InvalidInputError);
  });
});
