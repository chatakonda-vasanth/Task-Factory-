import { InvalidInputError } from './errors';

/** Deterministic pseudo-random generator backed by a single uint32 state. */
export interface SeededRandom {
  /** Seed the generator was created with. */
  readonly seed: number;
  /** Returns a float in the range `[0, 1)`. */
  nextFloat(): number;
  /** Returns an integer in the inclusive range `[minInclusive, maxInclusive]`. */
  nextInt(minInclusive: number, maxInclusive: number): number;
  /** Returns one uniformly chosen element; throws on an empty input. */
  pick<T>(items: readonly T[]): T;
  /** Returns a deterministically shuffled copy; the input is never mutated. */
  shuffle<T>(items: readonly T[]): T[];
}

const MULBERRY_INCREMENT = 0x6d2b79f5;
const UINT32_RANGE = 0x1_0000_0000;
const SHIFT_A = 15;
const SHIFT_B = 7;
const SHIFT_C = 14;
const ODD_OR_MASK = 1;
const MIX_MULTIPLIER = 61;

interface RandomState {
  value: number;
}

function nextFloatFrom(state: RandomState): number {
  state.value = (state.value + MULBERRY_INCREMENT) >>> 0;
  let mixed = state.value;
  mixed = Math.imul(mixed ^ (mixed >>> SHIFT_A), mixed | ODD_OR_MASK);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> SHIFT_B), mixed | MIX_MULTIPLIER);
  return ((mixed ^ (mixed >>> SHIFT_C)) >>> 0) / UINT32_RANGE;
}

function assertValidRange(minInclusive: number, maxInclusive: number): void {
  const isValid =
    Number.isSafeInteger(minInclusive) &&
    Number.isSafeInteger(maxInclusive) &&
    minInclusive <= maxInclusive;

  if (!isValid) {
    throw new InvalidInputError(
      `Range must be two safe integers with min <= max, received ${String(minInclusive)} and ${String(maxInclusive)}.`,
    );
  }
}

function nextIntFrom(state: RandomState, minInclusive: number, maxInclusive: number): number {
  assertValidRange(minInclusive, maxInclusive);
  const span = maxInclusive - minInclusive + 1;
  return minInclusive + Math.floor(nextFloatFrom(state) * span);
}

function pickFrom<T>(state: RandomState, items: readonly T[]): T {
  if (items.length === 0) {
    throw new InvalidInputError('Cannot pick from an empty list.');
  }

  const item = items.at(nextIntFrom(state, 0, items.length - 1));

  if (item === undefined) {
    throw new InvalidInputError('Picked index is outside the list.');
  }

  return item;
}

function shuffleFrom<T>(state: RandomState, items: readonly T[]): T[] {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = nextIntFrom(state, 0, index);
    const current = copy[index];
    const other = copy[swapIndex];

    if (current === undefined || other === undefined) {
      throw new InvalidInputError('Shuffle index is outside the list.');
    }

    copy[index] = other;
    copy[swapIndex] = current;
  }

  return copy;
}

function assertValidSeed(seed: number): void {
  if (!Number.isSafeInteger(seed)) {
    throw new InvalidInputError(`Seed must be a safe integer, received ${String(seed)}.`);
  }
}

/**
 * Creates a deterministic pseudo-random generator.
 *
 * The same seed always yields the same sequence, which keeps generated
 * evaluation tasks and their tests reproducible.
 *
 * @param seed - Safe integer seed; values are normalized to a uint32 state.
 * @returns Seeded generator with float, integer, pick and shuffle helpers.
 * @throws {InvalidInputError} When the seed is not a safe integer.
 */
export function createSeededRandom(seed: number): SeededRandom {
  assertValidSeed(seed);
  const state: RandomState = { value: seed >>> 0 };

  return {
    seed,
    nextFloat: (): number => nextFloatFrom(state),
    nextInt: (minInclusive, maxInclusive): number => nextIntFrom(state, minInclusive, maxInclusive),
    pick: <T>(items: readonly T[]): T => pickFrom(state, items),
    shuffle: <T>(items: readonly T[]): T[] => shuffleFrom(state, items),
  };
}
