import { describe, expect, test } from 'vitest';
import {
  applyOutcome,
  BINS,
  estimateWinChance,
  exactResults,
  FULL_HEALTH,
  playOut,
  resultBin,
  TURNS,
} from '../src/lib/battle';
import { createRandom, createTally, record } from '../src/lib/sampling';
import { samplingError } from './helpers';

function simulate(seed: number, battles: number) {
  const random = createRandom(seed);
  const tally = createTally(BINS);
  for (let i = 0; i < battles; i++) record(tally, resultBin(playOut(random).final));
  return tally;
}

const EXACT = exactResults();
const EXACT_WIN_CHANCE = EXACT.weights.slice(0, BINS / 2).reduce((a, b) => a + b, 0);

test.each(TURNS.map((turn) => [turn.actor, turn] as const))(
  'the chances for %s add up to 1',
  (_, { outcomes }) => {
    expect(outcomes.reduce((sum, { chance }) => sum + chance, 0)).toBeCloseTo(1);
  },
);

test('health stays between empty and full', () => {
  const heal = { chance: 1, target: 'party', change: 99 } as const;
  const hit = { chance: 1, target: 'robot', change: -99 } as const;
  expect(applyOutcome(FULL_HEALTH, heal).party).toBe(FULL_HEALTH.party);
  expect(applyOutcome(FULL_HEALTH, hit).robot).toBe(0);
});

test('results run from a flawless party win to a flawless robot win', () => {
  expect(resultBin({ party: FULL_HEALTH.party, robot: 0 })).toBe(0);
  expect(resultBin({ party: 1, robot: 0 })).toBe(BINS / 2 - 1);
  expect(resultBin({ party: 0, robot: 1 })).toBe(BINS / 2);
  expect(resultBin({ party: 0, robot: FULL_HEALTH.robot })).toBe(BINS - 1);
});

test.each(['party', 'robot'] as const)('every %s win is in the bar for its health', (side) => {
  const full = FULL_HEALTH[side];
  for (let left = 1; left <= full; left++) {
    const bin = resultBin({ party: 0, robot: 0, [side]: left });
    const step = side === 'party' ? BINS / 2 - 1 - bin : bin - BINS / 2;
    // Compare whole numbers, to avoid rounding errors: step/8 < left/full <= (step + 1)/8.
    expect(left * (BINS / 2), `${left} health`).toBeGreaterThan(step * full);
    expect(left * (BINS / 2), `${left} health`).toBeLessThanOrEqual((step + 1) * full);
  }
});

describe('the simulation agrees with the exact answer', () => {
  test('the exact chances add up to 1', () => {
    expect(EXACT.sum).toBeCloseTo(1, 10);
  });

  test.each([1, 2, 3])('seed %d converges on it', (seed) => {
    const tally = simulate(seed, 40_000);
    // 4 standard errors, so that a correct simulation almost never fails.
    const { chance, margin } = estimateWinChance(tally.counts);
    expect(Math.abs(chance - EXACT_WIN_CHANCE)).toBeLessThan((margin / 1.96) * 4);
    expect(samplingError(EXACT, tally)).toBeLessThan(0.02);
  });

  test('about 95% of confidence intervals contain it', () => {
    const hits = Array.from({ length: 300 }, (_, seed) => {
      const { wins, chance, margin } = estimateWinChance(simulate(seed, 100).counts);
      // The Wilson interval is centered slightly closer to 50% than the raw estimate.
      const center = (wins + 1.96 ** 2 / 2) / (100 + 1.96 ** 2);
      expect(Math.abs(center - chance)).toBeLessThan(0.02);
      return Math.abs(center - EXACT_WIN_CHANCE) <= margin;
    }).filter(Boolean);
    expect(hits.length / 300).toBeGreaterThan(0.9);
  });
});

describe('estimateWinChance', () => {
  const counts = (losses: number, wins: number) =>
    Array.from({ length: BINS }, (_, bin) => (bin === 0 ? wins : bin === BINS - 1 ? losses : 0));

  test('is wide open before any battle', () => {
    expect(estimateWinChance(counts(0, 0))).toMatchObject({ chance: 0.5, margin: 0.5 });
  });

  test('stays unsure after a single win', () => {
    const { chance, margin } = estimateWinChance(counts(0, 1));
    expect(chance).toBe(1);
    expect(margin).toBeGreaterThan(0.3);
  });

  test('is 10 times more precise with 100 times more battles', () => {
    const few = estimateWinChance(counts(400, 600)).margin;
    const many = estimateWinChance(counts(40_000, 60_000)).margin;
    expect(few / many).toBeCloseTo(10, 1);
  });
});
