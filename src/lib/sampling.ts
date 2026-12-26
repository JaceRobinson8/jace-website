// The statistics behind the home page scene: draw random samples from a hidden
// distribution, and count where they land.

/** A probability for each cell of a grid. */
export interface Distribution {
  /** Relative weights; they don't have to add up to 1. */
  weights: readonly number[];
  /** Running total of the weights, used to turn a random number into a cell. */
  cumulative: readonly number[];
  sum: number;
}

export interface Tally {
  counts: number[];
  total: number;
}

/**
 * Make a random number generator that always gives the same sequence for the same
 * seed, like `random.Random(seed)`. JavaScript's own `Math.random` can't be seeded.
 * This is the "mulberry32" algorithm.
 */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function createDistribution(weights: readonly number[]): Distribution {
  let sum = 0;
  const cumulative = weights.map((weight) => (sum += weight));
  return { weights, cumulative, sum };
}

export function createTally(cells: number): Tally {
  return { counts: Array.from({ length: cells }, () => 0), total: 0 };
}

/** Pick a cell with probability proportional to its weight (inverse transform sampling). */
export function sampleCell({ cumulative, sum }: Distribution, random: () => number): number {
  const goal = random() * sum;
  // Binary search for the first running total above the goal, like `bisect_right`.
  let low = 0;
  let high = cumulative.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((cumulative[middle] ?? 0) > goal) high = middle;
    else low = middle + 1;
  }
  return low;
}

export function record(tally: Tally, cell: number): void {
  tally.counts[cell] = (tally.counts[cell] ?? 0) + 1;
  tally.total += 1;
}

/**
 * How far the sampled shape is from the true one, from 0 (identical) to 1 (no overlap).
 * This is the total variation distance; it shrinks at about 1/√(number of samples).
 */
export function samplingError({ weights, sum }: Distribution, { counts, total }: Tally): number {
  if (total === 0) return 1;
  const gaps = weights.map((weight, cell) => Math.abs((counts[cell] ?? 0) / total - weight / sum));
  return gaps.reduce((a, b) => a + b, 0) / 2;
}
