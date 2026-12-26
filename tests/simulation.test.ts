import { expect, test } from 'vitest';
import { gridFor } from '../src/lib/arena';
import { resultBin } from '../src/lib/battle';
import { samplingError } from '../src/lib/sampling';
import {
  createSimulation,
  EXACT,
  finish,
  hasEnded,
  isFinished,
  LAST_ROUND,
  MAX_BATTLES,
  step,
  TICKS_PER_SECOND,
  turnsPlayed,
} from '../src/lib/simulation';

test('each round doubles the battles, and counts one sample for each', () => {
  const simulation = createSimulation(1);
  const totals: number[] = [];
  while (!isFinished(simulation)) {
    const { round } = simulation;
    const { total } = simulation.tally;
    step(simulation);
    if (simulation.round > round) totals.push(total);
  }
  totals.push(simulation.tally.total);
  expect(totals).toEqual(Array.from({ length: LAST_ROUND + 1 }, (_, round) => 2 ** round));
});

test('the chart always matches the battles that have ended on screen', () => {
  const simulation = createSimulation(2);
  for (let tick = 0; tick < 700; tick++) {
    step(simulation);
    const turns = turnsPlayed(simulation);
    const ended = simulation.live.filter(({ moments }) => hasEnded(moments.length, turns));
    const results = [...simulation.finished, ...ended.map(({ final }) => final)].map(resultBin);
    const counts = simulation.tally.counts.map((_, bin) => results.filter((r) => r === bin).length);
    expect(simulation.tally.counts).toEqual(counts);
  }
});

test('different seeds give different samples', () => {
  const [first, second] = [createSimulation(1), createSimulation(2)];
  finish(first);
  finish(second);
  expect(first.tally.counts).not.toEqual(second.tally.counts);
});

test('a finished run is close to the exact answer', () => {
  const simulation = createSimulation(4);
  finish(simulation);
  expect(simulation.tally.total).toBe(MAX_BATTLES);
  expect(samplingError(EXACT, simulation.tally)).toBeLessThan(0.05);
});

test('a run takes about a minute at most', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const simulation = createSimulation(seed);
    finish(simulation);
    expect(simulation.ticks / TICKS_PER_SECOND).toBeLessThan(65);
  }
});

test.each([160, 256])('a frame %d pixels tall has one whole-pixel tile per battle', (height) => {
  for (let round = 0; round <= LAST_ROUND; round++) {
    const { columns, rows } = gridFor(round, { width: 384, height });
    expect(columns * rows).toBe(2 ** round);
    expect([384 % columns, height % rows]).toEqual([0, 0]);
  }
});
