import { describe, expect, test } from 'vitest';
import {
  createDistribution,
  createRandom,
  createTally,
  record,
  sampleCell,
} from '../src/lib/sampling';
import { samplingError } from './helpers';

describe('createRandom', () => {
  const draw = (seed: number) => Array.from({ length: 5 }, createRandom(seed));

  test('repeats for the same seed and differs for another', () => {
    expect(draw(1)).toEqual(draw(1));
    expect(draw(1)).not.toEqual(draw(2));
  });

  test('is spread evenly from 0 to 1', () => {
    const values = Array.from({ length: 100_000 }, createRandom(7));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(mean).toBeCloseTo(0.5, 2);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

test.each([
  [0, 1],
  [0.24, 1],
  [0.26, 3],
  [0.999, 3],
])('a random number of %d picks cell %d and never an empty one', (value, cell) => {
  expect(sampleCell(createDistribution([0, 1, 0, 3, 0]), () => value)).toBe(cell);
});

test('error is 0 for a perfect match and 1 for no overlap', () => {
  const distribution = createDistribution([1, 1, 0]);
  const match = createTally(3);
  record(match, 0);
  record(match, 1);
  const miss = createTally(3);
  record(miss, 2);
  expect(samplingError(distribution, match)).toBe(0);
  expect(samplingError(distribution, miss)).toBe(1);
});
