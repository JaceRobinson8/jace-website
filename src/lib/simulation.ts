// One visitor's run. A battle plays out on screen while more and more are simulated behind
// the scenes, and every result is counted in the chart below it.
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

export interface Simulation {
  seed: number;
  random: () => number;
  tally: Tally;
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

function advanceShowcase(simulation: Simulation): void {
  const { showcase, random, tally, ticks } = simulation;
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
    record(tally, resultBin(showcase.health));
    return;
  }
  showcase.turn += 1;
  showcase.outcome = rollOutcome(showcase.turn, random);
  showcase.duration = turnDuration(ticks);
}

function simulateUntil(simulation: Simulation, battles: number): void {
  for (; simulation.simulated < battles; simulation.simulated++) {
    record(simulation.tally, playBattle(simulation.random));
  }
}

/** Move the simulation forward by one tick. */
export function step(simulation: Simulation): void {
  simulation.ticks += 1;
  advanceShowcase(simulation);
  simulateUntil(simulation, battlesDue(simulation.ticks));
}

/** Skip straight to a settled chart, for visitors who prefer no motion. */
export function finish(simulation: Simulation): void {
  simulateUntil(simulation, MAX_BATTLES);
}
