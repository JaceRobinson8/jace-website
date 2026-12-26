// The rules of the battle: a party of three against a giant robot.
import { createDistribution, sampleCell, type Distribution } from './sampling';

export type Side = 'party' | 'robot';
export type Actor = 'blade' | 'cannon' | 'medic' | 'robot';

/** Something that can happen on a turn. `change` is in health points: negative for damage. */
export interface Outcome {
  chance: number;
  target: Side;
  change: number;
}

export interface Turn {
  actor: Actor;
  outcomes: readonly Outcome[];
}

export type Health = Record<Side, number>;

export const FULL_HEALTH: Health = { party: 24, robot: 30 };

/** The order of play, repeated until one side has no health left. Change these to rebalance. */
export const TURNS: readonly Turn[] = [
  {
    actor: 'blade',
    outcomes: [
      { chance: 0.7, target: 'robot', change: -3 },
      { chance: 0.15, target: 'robot', change: -6 },
      { chance: 0.15, target: 'robot', change: 0 },
    ],
  },
  {
    actor: 'cannon',
    outcomes: [
      { chance: 0.6, target: 'robot', change: -2 },
      { chance: 0.2, target: 'robot', change: -5 },
      { chance: 0.2, target: 'robot', change: 0 },
    ],
  },
  {
    actor: 'medic',
    outcomes: [
      { chance: 0.6, target: 'party', change: 3 },
      { chance: 0.4, target: 'robot', change: -1 },
    ],
  },
  {
    actor: 'robot',
    outcomes: [
      { chance: 0.5, target: 'party', change: -6 },
      { chance: 0.25, target: 'party', change: -10 },
      { chance: 0.25, target: 'party', change: 0 },
    ],
  },
];

const CHANCES = TURNS.map(({ outcomes }) => createDistribution(outcomes.map((o) => o.chance)));

export function applyOutcome(health: Health, { target, change }: Outcome): Health {
  const value = Math.max(0, Math.min(FULL_HEALTH[target], health[target] + change));
  return { ...health, [target]: value };
}

export function isOver({ party, robot }: Health): boolean {
  return party === 0 || robot === 0;
}

/** Pick what happens on a turn. Turns past the end of the list start the next round. */
export function rollOutcome(turn: number, random: () => number): Outcome {
  const index = turn % TURNS.length;
  const chances = CHANCES[index];
  const outcome = chances && TURNS[index]?.outcomes[sampleCell(chances, random)];
  if (!outcome) throw new Error(`Turn ${index} has no outcomes`);
  return outcome;
}

/** Bars on each side of the chart. */
export const BINS_PER_SIDE = 8;
export const BINS = BINS_PER_SIDE * 2;

/**
 * Which bar a finished battle belongs to, from a flawless party win on the left to a
 * flawless robot win on the right, judged by how much health the winner has left.
 */
export function resultBin({ party, robot }: Health): number {
  const portion = (left: number, full: number) => Math.floor(((left - 1) / full) * BINS_PER_SIDE);
  return robot === 0
    ? BINS_PER_SIDE - 1 - portion(party, FULL_HEALTH.party)
    : BINS_PER_SIDE + portion(robot, FULL_HEALTH.robot);
}

/** One turn: the health beforehand, and what happens next. */
export interface Moment {
  health: Health;
  outcome: Outcome;
}

/** A complete recording of a battle. */
export interface Battle {
  moments: Moment[];
  final: Health;
}

export function playOut(random: () => number): Battle {
  const moments: Moment[] = [];
  let health = FULL_HEALTH;
  while (!isOver(health)) {
    const outcome = rollOutcome(moments.length, random);
    moments.push({ health, outcome });
    health = applyOutcome(health, outcome);
  }
  return { moments, final: health };
}

/** Play one battle to the end and return its bar. */
export function playBattle(random: () => number): number {
  return resultBin(playOut(random).final);
}

interface Situation {
  health: Health;
  chance: number;
}

/** Combine situations with equal health, adding up their chances. */
function merge(situations: readonly Situation[]): Situation[] {
  const merged = new Map<string, Situation>();
  for (const { health, chance } of situations) {
    const key = `${health.party}/${health.robot}`;
    merged.set(key, { health, chance: chance + (merged.get(key)?.chance ?? 0) });
  }
  return [...merged.values()];
}

/**
 * Work out the exact chance of each bar, with no random numbers. Track the probability of
 * every possible pair of health values, and push it forward one turn at a time.
 */
export function exactResults(): Distribution {
  const bins = Array.from({ length: BINS }, () => 0);
  let ongoing: Situation[] = [{ health: FULL_HEALTH, chance: 1 }];

  // Each battle is almost certainly over long before this many turns.
  for (let turn = 0; turn < 2000 && ongoing.length > 0; turn++) {
    const outcomes = TURNS[turn % TURNS.length]?.outcomes ?? [];
    const next = ongoing.flatMap(({ health, chance }) =>
      outcomes.map((outcome) => ({
        health: applyOutcome(health, outcome),
        chance: chance * outcome.chance,
      })),
    );
    for (const { health, chance } of next.filter((situation) => isOver(situation.health))) {
      const bin = resultBin(health);
      bins[bin] = (bins[bin] ?? 0) + chance;
    }
    ongoing = merge(next.filter((situation) => !isOver(situation.health)));
  }
  return createDistribution(bins);
}

export interface Estimate {
  wins: number;
  losses: number;
  /** Share of battles the party won, from 0 to 1. */
  chance: number;
  /** Half the width of the 95% confidence interval. */
  margin: number;
}

/**
 * Estimate the party's chance of winning. The margin is from the Wilson interval, which stays
 * sensible after only a few battles: the textbook formula would claim ±0 after a single win.
 */
export function estimateWinChance(counts: readonly number[]): Estimate {
  const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
  const wins = sum(counts.slice(0, BINS_PER_SIDE));
  const losses = sum(counts.slice(BINS_PER_SIDE));
  const total = wins + losses;
  if (total === 0) return { wins, losses, chance: 0.5, margin: 0.5 };

  const z = 1.96;
  const chance = wins / total;
  const spread = Math.sqrt((chance * (1 - chance)) / total + z ** 2 / (4 * total ** 2));
  return { wins, losses, chance, margin: (z * spread) / (1 + z ** 2 / total) };
}
