import { expect, test } from 'vitest';
import { BINS } from '../src/lib/battle';
import { axisTop, buildBars, describeBin, winnerOf } from '../src/lib/chart';
import { createTally, record } from '../src/lib/sampling';
import { EXACT } from '../src/lib/simulation';

test('bars show the share of battles next to the exact chance', () => {
  const tally = createTally(BINS);
  for (const bin of [3, 9, 9, 9]) record(tally, bin);
  const bars = buildBars(tally, EXACT);
  expect(bars[9]).toMatchObject({ battles: 3, share: 0.75 });
  expect(bars.reduce((sum, { exact }) => sum + exact, 0)).toBeCloseTo(1);
});

test('no battles means empty bars', () => {
  expect(buildBars(createTally(BINS), EXACT).every(({ share }) => share === 0)).toBe(true);
});

test.each([
  [1, 4],
  [5, 8],
  [19, 20],
  [610, 800],
])('a tallest bar of %d gets an axis up to %d', (battles, top) => {
  expect(axisTop([{ battles, share: 0, exact: 0, expected: 0 }])).toBe(top);
});

test('labels run from a flawless party win to a flawless robot win', () => {
  expect(describeBin(0)).toBe('Party wins with 88–100% health left');
  expect(describeBin(7)).toBe('Party wins with 0–13% health left');
  expect(describeBin(8)).toBe('Robot wins with 0–13% health left');
  expect(describeBin(15)).toBe('Robot wins with 88–100% health left');
  expect([winnerOf(7), winnerOf(8)]).toEqual(['party', 'robot']);
});
