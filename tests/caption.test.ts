import { expect, test } from 'vitest';
import { CAPTIONS, drawCaption, drawCountdown } from '../src/lib/caption';
import { drawLabel } from '../src/lib/font';
import { createFrame, type Frame } from '../src/lib/polygons';
import { createSimulation, finish, step } from '../src/lib/simulation';

const paintedPixels = ({ pixels }: Frame) =>
  pixels.filter((value, i) => i % 4 === 3 && value > 0).length;

function captionAfter(ticks: number): number {
  const frame = createFrame(384, 160);
  const simulation = createSimulation(1);
  for (let i = 0; i < ticks; i++) step(simulation);
  drawCaption(frame, simulation);
  return paintedPixels(frame);
}

test('every letter in the captions can be drawn', () => {
  const letters = new Set(CAPTIONS.flatMap(({ lines }) => [...lines.join('').toUpperCase()]));
  letters.delete(' ');
  for (const text of letters) {
    const frame = createFrame(16, 16);
    drawLabel(frame, { text, x: 8, y: 4, color: [255, 255, 255], scale: 1 });
    expect(paintedPixels(frame), text).toBeGreaterThan(0);
  }
});

test('every line fits on the screen', () => {
  for (const { center, lines } of CAPTIONS) {
    for (const line of lines) {
      const halfWidth = line.length * 4;
      expect(384 * center - halfWidth).toBeGreaterThanOrEqual(0);
      expect(384 * center + halfWidth).toBeLessThanOrEqual(384);
    }
  }
});

test('captions are typed out, and gone by the end', () => {
  expect(captionAfter(0)).toBe(0);
  expect(captionAfter(10)).toBeGreaterThan(0);
  expect(captionAfter(40)).toBeGreaterThan(captionAfter(10));

  const frame = createFrame(384, 160);
  const simulation = createSimulation(1);
  finish(simulation);
  drawCaption(frame, simulation);
  expect(paintedPixels(frame)).toBe(0);
});

test('the countdown shows a different number each second, then disappears', () => {
  const pictures = [3, 2, 1, 0].map((seconds) => {
    const frame = createFrame(384, 160);
    drawCountdown(frame, seconds);
    return frame;
  });
  expect(new Set(pictures.map(({ pixels }) => pixels.join())).size).toBe(4);
  expect(pictures.map(paintedPixels).at(-1)).toBe(0);
});
