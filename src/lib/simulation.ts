// One visitor's run. A battle plays out on screen while more and more are simulated behind
// the scenes, and every result drops a block onto the bar chart.
import {
  applyOutcome,
  BINS,
  exactResults,
  FULL_HEALTH,
  isOver,
  playBattle,
  resultBin,
  rollOutcome,
  type Health,
  type Outcome,
} from './battle';
import { createRandom, createTally, record, type Tally } from './sampling';

export const TICKS_PER_SECOND = 20;
/** Battles simulated behind the scenes before the run settles. */
export const MAX_BATTLES = 100_000;

export const EXACT = exactResults();
/** Height of the tallest bar once the chart has settled. */
const CHART_HEIGHT = 1.3;
const BLOCK_HEIGHT = 0.17;
const DROP_HEIGHT = 2.4;
const DROP_PER_TICK = 0.13;
const MAX_FALLING = 10;
const VICTORY_TICKS = 24;

/** The battle on screen. */
export interface Showcase {
  health: Health;
  turn: number;
  outcome: Outcome;
  /** Ticks spent on the current turn, out of `duration`. */
  elapsed: number;
  duration: number;
}

export interface FallingBlock {
  bin: number;
  y: number;
}

export interface Simulation {
  seed: number;
  random: () => number;
  tally: Tally;
  falling: FallingBlock[];
  /** Battles simulated behind the scenes so far. */
  simulated: number;
  showcase: Showcase;
  ticks: number;
}

/** Show the first battle at a readable pace, rush through the middle, then settle down again. */
function turnDuration(ticks: number): number {
  const seconds = ticks / TICKS_PER_SECOND;
  return seconds > 9 && seconds < 25 ? 6 : 12;
}

function startShowcase(random: () => number, ticks: number): Showcase {
  return {
    health: FULL_HEALTH,
    turn: 0,
    outcome: rollOutcome(0, random),
    elapsed: 0,
    duration: turnDuration(ticks),
  };
}

export function createSimulation(seed: number): Simulation {
  const random = createRandom(seed);
  return {
    seed,
    random,
    tally: createTally(BINS),
    falling: [],
    simulated: 0,
    showcase: startShowcase(random, 0),
    ticks: 0,
  };
}

/** How many battles should have been simulated by now: none at first, then a flood. */
export function battlesDue(ticks: number): number {
  const seconds = ticks / TICKS_PER_SECOND - 3;
  if (seconds <= 0) return 0;
  return Math.min(MAX_BATTLES, Math.floor(3 * seconds + 10 ** (seconds / 4) - 1));
}

/**
 * Height of a bar. Blocks start at full size. Once the chart is big enough they shrink as
 * more arrive, so that it settles at a fixed height.
 */
export function barHeight({ counts, total }: Tally, bin: number): number {
  const settled = CHART_HEIGHT / Math.max(...EXACT.weights) / Math.max(1, total);
  return (counts[bin] ?? 0) * Math.min(BLOCK_HEIGHT, settled);
}

function advanceShowcase(simulation: Simulation): void {
  const { showcase, random, ticks } = simulation;
  showcase.elapsed += 1;
  if (showcase.elapsed < showcase.duration) return;

  if (isOver(showcase.health)) {
    simulation.showcase = startShowcase(random, ticks);
    return;
  }
  showcase.health = applyOutcome(showcase.health, showcase.outcome);
  showcase.elapsed = 0;
  if (isOver(showcase.health)) {
    showcase.duration = VICTORY_TICKS;
    simulation.falling.push({ bin: resultBin(showcase.health), y: DROP_HEIGHT });
    return;
  }
  showcase.turn += 1;
  showcase.outcome = rollOutcome(showcase.turn, random);
  showcase.duration = turnDuration(ticks);
}

/** Move the simulation forward by one tick. */
export function step(simulation: Simulation): void {
  const { tally, random } = simulation;
  simulation.ticks += 1;

  simulation.falling = simulation.falling.filter((block) => {
    block.y -= DROP_PER_TICK;
    if (block.y > barHeight(tally, block.bin)) return true;
    record(tally, block.bin);
    return false;
  });
  advanceShowcase(simulation);

  for (; simulation.simulated < battlesDue(simulation.ticks); simulation.simulated++) {
    const bin = playBattle(random);
    // There are soon far too many battles to show a block falling for each one.
    if (simulation.falling.length < MAX_FALLING) simulation.falling.push({ bin, y: DROP_HEIGHT });
    else record(tally, bin);
  }
}

/** Skip straight to a settled chart, for visitors who prefer no motion. */
export function finish(simulation: Simulation): void {
  for (; simulation.simulated < MAX_BATTLES; simulation.simulated++) {
    record(simulation.tally, playBattle(simulation.random));
  }
}
