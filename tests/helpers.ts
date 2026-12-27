import type { Distribution, Tally } from '../src/lib/sampling';

/**
 * How far the sampled shape is from the true one, from 0 (identical) to 1 (no overlap).
 * This is the total variation distance; it shrinks at about 1/√(number of samples).
 */
export function samplingError({ weights, sum }: Distribution, { counts, total }: Tally): number {
  if (total === 0) return 1;
  const gaps = weights.map((weight, cell) => Math.abs((counts[cell] ?? 0) / total - weight / sum));
  return gaps.reduce((a, b) => a + b, 0) / 2;
}
