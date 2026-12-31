import { expect, test } from 'vitest';
import { drawNarrator } from '../src/lib/narrator';
import { createFrame } from '../src/lib/polygons';

function portraitAt(seconds: number) {
  const frame = createFrame(120, 100);
  drawNarrator(frame, seconds);
  return frame;
}

test('fills the middle of the portrait and leaves the background transparent', () => {
  const { pixels, width } = portraitAt(0);
  const alphaAt = (x: number, y: number) => pixels[(y * width + x) * 4 + 3];
  expect(alphaAt(60, 50)).toBe(255);
  expect(alphaAt(0, 0)).toBe(0);
});

test('moves over time', () => {
  expect(portraitAt(1).pixels).not.toEqual(portraitAt(0).pixels);
});

test('leaves nothing behind from the previous moment', () => {
  const reused = portraitAt(1);
  drawNarrator(reused, 0);
  expect(reused.pixels).toEqual(portraitAt(0).pixels);
});
