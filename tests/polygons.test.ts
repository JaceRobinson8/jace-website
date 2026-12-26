import { describe, expect, test } from 'vitest';
import {
  createFrame,
  fillTriangle,
  normal,
  project,
  type Camera,
  type Frame,
} from '../src/lib/polygons';
import { DAY, drawScene, NIGHT } from '../src/lib/scene';

const WHITE = [255, 255, 255] as const;
const point = (x: number, y: number) => ({ x, y, depth: 1 });

function isPainted(frame: Frame, x: number, y: number): boolean {
  return frame.pixels[(y * frame.width + x) * 4 + 3] === 255;
}

describe('fillTriangle', () => {
  test('paints inside the triangle only', () => {
    const frame = createFrame(10, 10);
    fillTriangle(frame, [point(0, 0), point(9, 0), point(0, 9)], WHITE);
    expect(isPainted(frame, 2, 2)).toBe(true);
    expect(isPainted(frame, 8, 8)).toBe(false);
  });

  test('skips triangles facing away', () => {
    const frame = createFrame(10, 10);
    fillTriangle(frame, [point(0, 0), point(0, 9), point(9, 0)], WHITE);
    expect(isPainted(frame, 2, 2)).toBe(false);
  });
});

describe('project', () => {
  const camera: Camera = { position: { x: 0, y: 0, z: 0 }, pitch: 0, focalLength: 100 };
  const frame = createFrame(320, 150);

  test('puts a point straight ahead in the middle', () => {
    expect(project({ x: 0, y: 0, z: 5 }, camera, frame)).toEqual({ x: 160, y: 75, depth: 5 });
  });

  test('snaps to whole pixels', () => {
    expect(project({ x: 1, y: 1, z: 3 }, camera, frame)).toMatchObject({ x: 193, y: 42 });
  });

  test('ignores points behind the camera', () => {
    expect(project({ x: 0, y: 0, z: -5 }, camera, frame)).toBeNull();
  });
});

test('a flat face on the ground points up', () => {
  const face = {
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0, z: 0 },
    ],
    color: WHITE,
  } as const;
  expect(normal(face)).toEqual({ x: 0, y: 1, z: 0 });
});

test('the scene fills the frame using only 5 bits per color', () => {
  const frame = createFrame(64, 30);
  drawScene(frame, 1, DAY);
  const channels = [...frame.pixels];
  expect(channels.every((value, i) => (i % 4 === 3 ? value === 255 : value % 8 === 0))).toBe(true);
});

test('day and night look different', () => {
  const day = createFrame(64, 30);
  const night = createFrame(64, 30);
  drawScene(day, 1, DAY);
  drawScene(night, 1, NIGHT);
  expect(day.pixels).not.toEqual(night.pixels);
});
