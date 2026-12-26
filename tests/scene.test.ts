import { expect, test } from 'vitest';
import { createFrame } from '../src/lib/polygons';
import { DAY, drawScene, NIGHT } from '../src/lib/scene';
import { createSimulation, step } from '../src/lib/simulation';

function render(palette = DAY) {
  const frame = createFrame(64, 30);
  const simulation = createSimulation(1);
  for (let i = 0; i < 100; i++) step(simulation);
  drawScene(frame, simulation, palette);
  return frame;
}

test('the scene fills the frame using only 5 bits per color', () => {
  const channels = [...render().pixels];
  expect(channels.every((value, i) => (i % 4 === 3 ? value === 255 : value % 8 === 0))).toBe(true);
});

test('day and night look different', () => {
  expect(render(DAY).pixels).not.toEqual(render(NIGHT).pixels);
});
