// The numbers and labels behind the bar chart of results. See src/components/ResultsChart.astro.
import { BINS_PER_SIDE, type Side } from './battle';
import type { Distribution, Tally } from './sampling';

/** Horizontal lines on the chart, including the one at zero. */
export const GRID_LINES = 5;

/** Heights the vertical axis can have. Each divides into round numbers at the grid lines. */
const AXIS_TOPS = [0.16, 0.2, 0.4, 1] as const;

export interface Bar {
  battles: number;
  /** Share of simulated battles that ended this way, from 0 to 1. */
  share: number;
  /** The true chance of ending this way. */
  exact: number;
}

export function buildBars({ counts, total }: Tally, { weights, sum }: Distribution): Bar[] {
  return weights.map((weight, bin) => {
    const battles = counts[bin] ?? 0;
    return { battles, share: battles / Math.max(1, total), exact: weight / sum };
  });
}

/** The shortest axis that fits every bar. */
export function axisTop(bars: readonly Bar[]): number {
  const tallest = Math.max(...bars.map(({ share, exact }) => Math.max(share, exact)));
  return AXIS_TOPS.find((top) => top >= tallest) ?? 1;
}

export function winnerOf(bin: number): Side {
  return bin < BINS_PER_SIDE ? 'robot' : 'party';
}

/** For example "Party wins with 25–38% health left". */
export function describeBin(bin: number): string {
  const winner = winnerOf(bin);
  const step = winner === 'robot' ? BINS_PER_SIDE - 1 - bin : bin - BINS_PER_SIDE;
  const percent = (value: number) => Math.round((value / BINS_PER_SIDE) * 100);
  const name = winner === 'robot' ? 'Robot' : 'Party';
  return `${name} wins with ${percent(step)}–${percent(step + 1)}% health left`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}
