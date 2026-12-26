import { expect, test } from 'vitest';
import { createArena } from '../src/lib/arena';
import { createFrame, type Color, type Frame } from '../src/lib/polygons';
import { DAY, NIGHT } from '../src/lib/scene';
import { createSimulation, finish, step, winner } from '../src/lib/simulation';

function render(ticks: number, palette = DAY) {
  const frame = createFrame(384, 160);
  const simulation = createSimulation(1);
  for (let i = 0; i < ticks; i++) step(simulation);
  createArena(frame)(simulation, palette);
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

test('day and night look different', () => {
  expect(render(100, DAY).pixels).not.toEqual(render(100, NIGHT).pixels);
});

test('the final screen is blue and red in proportion to the results', () => {
  const frame = createFrame(384, 160);
  const simulation = createSimulation(3);
  finish(simulation);
  createArena(frame)(simulation, DAY);
  const all = [...simulation.finished, ...simulation.live.map(({ final }) => final)];
  const wins = all.filter((health) => winner(health) === 'party').length;
  const blue = countPixels(frame, DAY.party);
  const red = countPixels(frame, DAY.robot);
  expect(blue / (blue + red)).toBeCloseTo(wins / all.length, 5);
});
