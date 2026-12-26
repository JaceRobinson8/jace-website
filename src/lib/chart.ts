// The numbers and labels behind the bar chart of results. See src/components/ResultsChart.astro.
import { BINS_PER_SIDE, type Side } from './battle';
import type { Distribution, Tally } from './sampling';

/** Horizontal lines on the chart, including the one at zero. */
export const GRID_LINES = 5;

/** Heights the vertical axis can have. Each divides into whole numbers at the grid lines. */
const AXIS_TOPS = [4, 8, 20, 40, 80, 200, 400, 800] as const;

/** Up to this height, bars are drawn as a stack of separate blocks, one per battle. */
export const MAX_BLOCKS = 20;

export interface Bar {
  battles: number;
  /** Share of simulated battles that ended this way, from 0 to 1. */
  share: number;
  /** The true chance of ending this way. */
  exact: number;
  /** How many battles the true chance predicts out of those simulated so far. */
  expected: number;
}

export function buildBars({ counts, total }: Tally, { weights, sum }: Distribution): Bar[] {
  return weights.map((weight, bin) => {
    const battles = counts[bin] ?? 0;
    const exact = weight / sum;
    return { battles, share: battles / Math.max(1, total), exact, expected: exact * total };
  });
}

/** The shortest axis that fits every bar. */
export function axisTop(bars: readonly Bar[]): number {
  const tallest = Math.max(...bars.map(({ battles, expected }) => Math.max(battles, expected)));
  return AXIS_TOPS.find((top) => top >= tallest) ?? tallest;
}

export function winnerOf(bin: number): Side {
  return bin < BINS_PER_SIDE ? 'party' : 'robot';
}

/** For example "Party wins with 25–38% health left". */
export function describeBin(bin: number): string {
  const winner = winnerOf(bin);
  const step = winner === 'party' ? BINS_PER_SIDE - 1 - bin : bin - BINS_PER_SIDE;
  const percent = (value: number) => Math.round((value / BINS_PER_SIDE) * 100);
  const name = winner === 'robot' ? 'Robot' : 'Party';
  return `${name} wins with ${percent(step)}–${percent(step + 1)}% health left`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}
