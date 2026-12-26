// One visitor's run: blocks fall one by one, then faster and faster, until the pile
// of random samples has taken the shape of a hidden island.
import {
  createDistribution,
  createRandom,
  createTally,
  record,
  sampleCell,
  type Tally,
} from './sampling';

export const GRID = 26;
export const CELL_SIZE = 0.32;
export const TICKS_PER_SECOND = 20;
export const MAX_SAMPLES = 1_000_000;

const BLOCK_HEIGHT = 0.24;
const DROP_HEIGHT = 5;
const DROP_PER_TICK = 0.3;
const MAX_FALLING = 24;

export interface FallingBlock {
  cell: number;
  y: number;
}

export interface Simulation {
  seed: number;
  random: () => number;
  tally: Tally;
  falling: FallingBlock[];
  ticks: number;
}

/** The hidden shape. Every run is sampled from it, so every run ends up looking like it. */
function islandHeight(x: number, z: number): number {
  const shore = 1 - Math.hypot(x * 0.95, z * 1.1) / (3.7 + 0.35 * Math.sin(Math.atan2(z, x) * 3));
  if (shore <= 0) return 0;
  const peak = 2.5 * Math.exp(-((x + 0.6) ** 2 + (z - 0.4) ** 2) / 1.2);
  const hill = 1 * Math.exp(-((x - 1.5) ** 2 + (z + 0.4) ** 2) / 0.8);
  return 0.12 + shore * 0.9 + peak + hill;
}

export const ISLAND = createDistribution(
  Array.from({ length: GRID * GRID }, (_, cell) => {
    const x = ((cell % GRID) + 0.5 - GRID / 2) * CELL_SIZE;
    const z = (Math.floor(cell / GRID) + 0.5 - GRID / 2) * CELL_SIZE;
    return islandHeight(x, z);
  }),
);

export function createSimulation(seed: number): Simulation {
  return {
    seed,
    random: createRandom(seed),
    tally: createTally(GRID * GRID),
    falling: [],
    ticks: 0,
  };
}

/** How many samples should have been released by now: a trickle that turns into a flood. */
export function samplesDue(ticks: number): number {
  const seconds = ticks / TICKS_PER_SECOND;
  return Math.min(MAX_SAMPLES, Math.floor(8 * seconds + 10 ** (seconds / 4)));
}

/**
 * Height of a column. Blocks start at full size. Once the pile is big enough they shrink
 * as more arrive, so that the total volume always matches the hidden island's.
 */
export function columnHeight({ counts, total }: Tally, cell: number): number {
  return (counts[cell] ?? 0) * Math.min(BLOCK_HEIGHT, ISLAND.sum / Math.max(1, total));
}

/** Move the simulation forward by one tick. */
export function step(simulation: Simulation): void {
  const { tally, random } = simulation;
  simulation.ticks += 1;

  simulation.falling = simulation.falling.filter((block) => {
    block.y -= DROP_PER_TICK;
    if (block.y > columnHeight(tally, block.cell)) return true;
    record(tally, block.cell);
    return false;
  });

  const released = tally.total + simulation.falling.length;
  for (let i = released; i < samplesDue(simulation.ticks); i++) {
    const cell = sampleCell(ISLAND, random);
    // There are soon far too many samples to show each one falling.
    if (simulation.falling.length < MAX_FALLING) simulation.falling.push({ cell, y: DROP_HEIGHT });
    else record(tally, cell);
  }
}

/** Skip straight to the end, for visitors who prefer no motion. */
export function finish(simulation: Simulation): void {
  while (simulation.tally.total < MAX_SAMPLES) {
    record(simulation.tally, sampleCell(ISLAND, simulation.random));
  }
  simulation.falling = [];
}
