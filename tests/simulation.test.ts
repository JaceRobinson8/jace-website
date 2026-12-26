import { expect, test } from 'vitest';
import { isOver } from '../src/lib/battle';
import { samplingError } from '../src/lib/sampling';
import {
  barHeight,
  battlesDue,
  createSimulation,
  EXACT,
  finish,
  MAX_BATTLES,
  step,
} from '../src/lib/simulation';

function run(seed: number, ticks: number) {
  const simulation = createSimulation(seed);
  let shown = 0;
  for (let i = 0; i < ticks; i++) {
    const wasOver = isOver(simulation.showcase.health);
    step(simulation);
    if (!wasOver && isOver(simulation.showcase.health)) shown += 1;
  }
  return { ...simulation, shown };
}

test('every battle, shown or not, is counted exactly once', () => {
  const { tally, falling, simulated, shown } = run(1, 300);
  expect(shown).toBeGreaterThan(0);
  expect(simulated).toBe(battlesDue(300));
  expect(tally.total + falling.length).toBe(simulated + shown);
});

test('different seeds start out different', () => {
  expect(run(1, 200).tally.counts).not.toEqual(run(2, 200).tally.counts);
});

test('a finished run matches the exact answer', () => {
  const simulation = createSimulation(4);
  finish(simulation);
  expect(simulation.tally.total).toBe(MAX_BATTLES);
  expect(samplingError(EXACT, simulation.tally)).toBeLessThan(0.015);
});

test('bars stay a sensible height however many battles there are', () => {
  for (const ticks of [100, 250, 400, 560]) {
    const { tally } = run(3, ticks);
    const tallest = Math.max(...tally.counts.map((_, bin) => barHeight(tally, bin)));
    expect(tallest).toBeLessThan(2.5);
  }
});
