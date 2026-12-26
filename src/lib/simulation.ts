// One visitor's run. It starts with a single battle, then doubles the number on screen each
// round: 1, 2, 4, 8 and so on. Finished battles stay on screen while new ones join them, so
// there is always exactly one battle on screen for each sample in the chart.
import {
  BINS,
  exactResults,
  isOver,
  playOut,
  resultBin,
  type Battle,
  type Health,
  type Outcome,
} from './battle';
import { createRandom, createTally, record, type Tally } from './sampling';

export const TICKS_PER_SECOND = 20;
export const EXACT = exactResults();

/** The slowest a turn is ever shown. */
const TICKS_PER_TURN = 8;

/** For each round, the longest its battles may take and the pause afterward, in ticks. */
const ROUNDS = [
  { battle: 160, pause: 36 },
  { battle: 120, pause: 28 },
  { battle: 100, pause: 22 },
  { battle: 80, pause: 18 },
  { battle: 80, pause: 14 },
  { battle: 60, pause: 10 },
  { battle: 50, pause: 8 },
  { battle: 40, pause: 8 },
  { battle: 30, pause: 8 },
  { battle: 30, pause: 8 },
  { battle: 30, pause: 8 },
  { battle: 30, pause: 8 },
  { battle: 30, pause: 0 },
] as const;

export const LAST_ROUND = ROUNDS.length - 1;
export const MAX_BATTLES = 2 ** LAST_ROUND;

/** One moment of a battle, ready to draw. */
export interface Showcase {
  health: Health;
  turn: number;
  outcome: Outcome;
  /** How far through the turn we are, from 0 to 1. */
  progress: number;
}

export interface Simulation {
  seed: number;
  random: () => number;
  tally: Tally;
  round: number;
  /** How the battles from earlier rounds ended. */
  finished: Health[];
  /** This round's battles. They are worked out in advance, then played back. */
  live: Battle[];
  /** Ticks since this round began. */
  elapsed: number;
  ticks: number;
}

export function createSimulation(seed: number): Simulation {
  const random = createRandom(seed);
  return {
    seed,
    random,
    tally: createTally(BINS),
    round: 0,
    finished: [],
    live: [playOut(random)],
    elapsed: 0,
    ticks: 0,
  };
}

function longestBattle({ live }: Simulation): number {
  return live.reduce((longest, { moments }) => Math.max(longest, moments.length), 0);
}

/** Every battle in a round runs at the same speed, set so that the longest fits. */
function ticksPerTurn(simulation: Simulation): number {
  const limit = ROUNDS[simulation.round]?.battle ?? 1;
  return Math.min(TICKS_PER_TURN, limit / longestBattle(simulation));
}

/** How many turns of this round have been played, including part of the current one. */
export function turnsPlayed(simulation: Simulation): number {
  return simulation.elapsed / ticksPerTurn(simulation);
}

export function showcaseAt({ moments, final }: Battle, turns: number): Showcase {
  const turn = Math.floor(turns);
  const moment = moments[turn];
  if (moment) return { ...moment, turn, progress: turns - turn };
  return showResult(final);
}

/** The scene after a battle has ended. */
export function showResult(health: Health): Showcase {
  return { health, turn: 0, outcome: { chance: 1, target: 'party', change: 0 }, progress: 0 };
}

function isRoundOver(simulation: Simulation): boolean {
  const pause = ROUNDS[simulation.round]?.pause ?? 0;
  const playback = Math.ceil(longestBattle(simulation) * ticksPerTurn(simulation));
  return simulation.elapsed >= playback + pause;
}

export function isFinished(simulation: Simulation): boolean {
  return simulation.round === LAST_ROUND && isRoundOver(simulation);
}

/** Keep every battle so far, and start as many again. */
function startNextRound(simulation: Simulation): void {
  const { finished, live, random } = simulation;
  for (const { final } of live) finished.push(final);
  simulation.live = Array.from({ length: finished.length }, () => playOut(random));
  simulation.round += 1;
  simulation.elapsed = 0;
}

/** Move the simulation forward by one tick. */
export function step(simulation: Simulation): void {
  if (isFinished(simulation)) return;
  simulation.ticks += 1;
  if (isRoundOver(simulation)) {
    startNextRound(simulation);
    return;
  }
  const before = turnsPlayed(simulation);
  simulation.elapsed += 1;
  const after = turnsPlayed(simulation);
  // Count each battle at the moment it ends on screen.
  for (const { moments, final } of simulation.live) {
    if (hasEnded(moments.length, after) && !hasEnded(moments.length, before)) {
      record(simulation.tally, resultBin(final));
    }
  }
}

/** Allows for rounding errors in the division, so that no battle is ever missed. */
export function hasEnded(length: number, turns: number): boolean {
  return turns >= length - 1e-6;
}

/** Skip straight to the end, for visitors who prefer no motion. */
export function finish(simulation: Simulation): void {
  while (!isFinished(simulation)) step(simulation);
}

export function winner(health: Health): 'party' | 'robot' | null {
  if (!isOver(health)) return null;
  return health.robot === 0 ? 'party' : 'robot';
}
