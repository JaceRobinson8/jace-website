import { expect, test } from 'vitest';
import { samplingError } from '../src/lib/sampling';
import {
  createSimulation,
  finish,
  GRID,
  ISLAND,
  MAX_SAMPLES,
  samplesDue,
  step,
} from '../src/lib/simulation';

function run(seed: number, ticks: number) {
  const simulation = createSimulation(seed);
  for (let i = 0; i < ticks; i++) step(simulation);
  return simulation;
}

test('no sample is lost between falling and landing', () => {
  const { tally, falling } = run(1, 200);
  expect(tally.total + falling.length).toBe(samplesDue(200));
  expect(tally.counts.reduce((a, b) => a + b, 0)).toBe(tally.total);
});

test('different seeds start out different', () => {
  expect(run(1, 100).tally.counts).not.toEqual(run(2, 100).tally.counts);
});

test('every seed converges on the same island', () => {
  for (const seed of [1, 2, 3]) {
    const simulation = createSimulation(seed);
    finish(simulation);
    expect(simulation.tally.total).toBe(MAX_SAMPLES);
    expect(samplingError(ISLAND, simulation.tally)).toBeLessThan(0.02);
  }
});

test('100 times more samples cut the error by about 10', () => {
  // Ticks at which about 1,000 and 100,000 samples have landed.
  const early = run(5, 235).tally;
  const late = run(5, 400).tally;
  const improvement = samplingError(ISLAND, early) / samplingError(ISLAND, late);
  const expected = Math.sqrt(late.total / early.total);
  expect(improvement / expected).toBeGreaterThan(0.75);
  expect(improvement / expected).toBeLessThan(1.25);
});

test('the island stays clear of the edge of the grid', () => {
  const isEdge = (i: number) => i === 0 || i === GRID - 1;
  const edges = ISLAND.weights.filter((_, c) => isEdge(c % GRID) || isEdge(Math.floor(c / GRID)));
  expect(edges.every((weight) => weight === 0)).toBe(true);
});
