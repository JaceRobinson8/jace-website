import { expect, test } from 'vitest';
import { createArena } from '../src/lib/arena';
import { createFrame, type Color, type Frame } from '../src/lib/polygons';
import { createSimulation, finish, step, winner } from '../src/lib/simulation';
import { COLORS } from '../src/lib/view';

function render(ticks: number) {
  const frame = createFrame(384, 160);
  const simulation = createSimulation(1);
  for (let i = 0; i < ticks; i++) step(simulation);
  createArena(frame)(simulation);
  return frame;
}

/** How many pixels are close to a color, allowing for dithering. */
function countPixels({ pixels }: Frame, color: Color): number {
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (color.every((value, channel) => Math.abs((pixels[i + channel] ?? 0) - value) <= 12))
      count++;
  }
  return count;
}

test('the scene fills the frame using only 5 bits per color', () => {
  const channels = [...render(100).pixels];
  expect(channels.every((value, i) => (i % 4 === 3 ? value === 255 : value % 8 === 0))).toBe(true);
});

test('the final screen is blue and red in proportion to the results', () => {
  const frame = createFrame(384, 160);
  const simulation = createSimulation(3);
  finish(simulation);
  createArena(frame)(simulation);
  const all = [...simulation.finished, ...simulation.live.map(({ final }) => final)];
  const wins = all.filter((health) => winner(health) === 'party').length;
  const blue = countPixels(frame, COLORS.party);
  const red = countPixels(frame, COLORS.robot);
  expect(blue / (blue + red)).toBeCloseTo(wins / all.length, 5);
});
