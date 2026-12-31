// The narrator: a toy brick figure, built from the same low-poly parts as the fighters.
import { transform, tube } from './models';
import { rotateY, type Camera, type Color, type Face, type Frame, type Vec3 } from './polygons';
import { drawFaces } from './view';

// Brighter than 255 on purpose: the light dims every face, and this keeps the plastic vivid.
const YELLOW: Color = [320, 262, 72];
const BLUE: Color = [72, 72, 196];
const TEAL: Color = [84, 196, 212];
const GRAY: Color = [184, 188, 180];
const WHITE: Color = [330, 330, 330];
const BLACK: Color = [16, 16, 16];
const INK: Color = [40, 32, 56];

/** Close enough to fill a small portrait with the head and shoulders. */
const CAMERA: Camera = { position: { x: 0.1, y: 2.45, z: -7 }, pitch: 0.14, focalLength: 262 };
/** Faces the camera, but looks a little to the right, toward the speech bubble. */
const BODY_ANGLE = -1.08;
const BLINK_EVERY_SECONDS = 4;
const BLINK_SECONDS = 0.15;

type Triple = readonly [x: number, y: number, z: number];

interface Block {
  /** Center of the base. */
  at: Triple;
  /** Depth (x), height (y) and width (z). */
  size: Triple;
  /** How much is shaved off every edge. */
  bevel: number;
  color: Color;
}

/** A block with every edge shaved off, so that each one catches the light. */
function beveledBlock({ at: [x, y, z], size, bevel, color }: Block): Face[] {
  const [depth, height, width] = size;
  // Eight corners around the block at one height, clockwise from above.
  const ring = (level: number, inset: number): Vec3[] => {
    const [i, k] = [depth / 2 - inset, width / 2 - inset];
    const outline = [
      [-i, bevel - k],
      [bevel - i, -k],
      [i - bevel, -k],
      [i, bevel - k],
      [i, k - bevel],
      [i - bevel, k],
      [bevel - i, k],
      [-i, k - bevel],
    ] as const;
    return outline.map(([dx, dz]) => ({ x: x + dx, y: y + level, z: z + dz }));
  };
  const rings = [ring(0, bevel), ring(bevel, 0), ring(height - bevel, 0), ring(height, bevel)];
  const walls = rings.slice(1).flatMap((upper, i) => joinRings(rings[i] ?? [], upper, color));
  const top = { x, y: y + height, z };
  const lid = joinRings(rings[3] ?? [], Array<Vec3>(8).fill(top), color);
  return [...walls, ...lid];
}

/** The strip of faces between one ring of corners and the ring above it. */
function joinRings(lower: readonly Vec3[], upper: readonly Vec3[], color: Color): Face[] {
  return lower.flatMap((a, i): Face[] => {
    const next = (i + 1) % lower.length;
    const [b, c, d] = [upper[i], upper[next], lower[next]];
    if (!b || !c || !d) return [];
    return [
      { points: [a, b, c], color },
      { points: [a, c, d], color },
    ];
  });
}

interface Arc {
  center: Triple;
  radius: number;
  /** Angles in degrees: 0 points to the figure's left, and 90 points up. */
  from: number;
  to: number;
  thickness: number;
  color: Color;
}

/** A curved rod facing forward, used for the smile and the clip-shaped hands. */
function arc({ center: [x, y, z], radius, from, to, thickness, color }: Arc): Face[] {
  const pieces = 6;
  const pointAt = (index: number): Triple => {
    const angle = ((from + ((to - from) * index) / pieces) * Math.PI) / 180;
    return [x, y + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
  };
  return Array.from({ length: pieces }, (_, i) =>
    tube({
      from: pointAt(i),
      to: pointAt(i + 1),
      radius: [thickness, thickness],
      color,
      sides: 4,
    }),
  ).flat();
}

/** A flat disc facing forward. */
function disc([x, y, z]: Triple, radius: number, color: Color): Face[] {
  return tube({
    from: [x - 0.02, y, z],
    to: [x, y, z],
    radius: [radius, radius],
    color,
    sides: 12,
  });
}

const BODY: Face[] = beveledBlock({
  at: [0, -0.3, 0],
  size: [0.62, 1.42, 1.02],
  bevel: 0.1,
  color: BLUE,
});

const HEAD: Face[] = beveledBlock({
  at: [0, 1.12, 0],
  size: [1.1, 1.12, 1.5],
  bevel: 0.15,
  color: YELLOW,
});
const STUD: Face[] = tube({
  from: [0, 2.22, 0],
  to: [0, 2.4, 0],
  radius: [0.36, 0.36],
  color: GRAY,
  sides: 12,
});

const EYES = [0.33, -0.33] as const;
const EYE_WHITES: Face[] = EYES.flatMap((z) => disc([0.57, 1.82, z], 0.2, WHITE));
const PUPILS: Face[] = EYES.flatMap((z) => disc([0.59, 1.81, z + 0.02], 0.13, BLACK));
const CLOSED_EYES: Face[] = EYES.flatMap((z) =>
  arc({ center: [0.57, 1.88, z], radius: 0.18, from: 200, to: 340, thickness: 0.03, color: INK }),
);
const SMILE: Face[] = arc({
  center: [0.57, 1.66, 0],
  radius: 0.3,
  from: 210,
  to: 330,
  thickness: 0.035,
  color: INK,
});

/** A round shoulder, straight sleeve, wrist and clip-shaped hand. The arm hangs down, or is raised to wave. */
function buildArm(side: 1 | -1, raised: boolean): Face[] {
  const shoulder: Triple = [0, 0.88, side * 0.45];
  const cuff: Triple = raised ? [0.1, 1.08, side * 1.2] : [0.2, 0.12, side * 0.88];
  const hand: Triple = raised ? [0.12, 1.42, side * 1.36] : [0.28, -0.14, side * 0.95];
  const middle: Triple = [cuff[0] / 2, (shoulder[1] + cuff[1]) / 2, (shoulder[2] + cuff[2]) / 2];
  const wrist: Triple = raised ? [0.12, 1.24, side * 1.29] : [0.25, 0.04, side * 0.91];
  // The gap in the clip points away from the cuff.
  const gap = raised ? 75 : 270;
  return [
    ...tube({ from: middle, to: cuff, radius: [0.17, 0.17], color: BLUE }),
    ...tube({ from: shoulder, to: middle, radius: [0.25, 0.25], color: TEAL, sides: 8 }),
    ...tube({ from: cuff, to: wrist, radius: [0.1, 0.1], color: YELLOW }),
    ...arc({
      center: hand,
      radius: 0.2,
      from: gap + 45,
      to: gap + 315,
      thickness: 0.075,
      color: YELLOW,
    }),
  ];
}
const RAISED_ARM = buildArm(1, true);
const LOWERED_ARM = buildArm(-1, false);

/** Tilt the raised arm up and down about the shoulder. */
function wave(angle: number): (point: Vec3) => Vec3 {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [y, z] = [0.9, 0.5];
  return (point) => ({
    x: point.x,
    y: y + (point.y - y) * cos + (point.z - z) * sin,
    z: z + (point.z - z) * cos - (point.y - y) * sin,
  });
}

/** Draw the narrator at a moment in time, over a transparent background. */
export function drawNarrator(frame: Frame, seconds: number): void {
  frame.pixels.fill(0);
  const body = { frame, sway: rotateY(BODY_ANGLE), camera: CAMERA };
  const head = { ...body, sway: rotateY(BODY_ANGLE + Math.sin(seconds * 1.3) * 0.12) };
  const blinking = seconds % BLINK_EVERY_SECONDS > BLINK_EVERY_SECONDS - BLINK_SECONDS;
  const eyes = blinking ? [CLOSED_EYES] : [EYE_WHITES, PUPILS];

  // Drawn in layers from back to front, so that flat details never sink into the block behind.
  drawFaces(body, transform(RAISED_ARM, wave(Math.sin(seconds * 4) * 0.08)));
  for (const layer of [BODY, LOWERED_ARM]) drawFaces(body, layer);
  for (const layer of [HEAD, STUD, ...eyes, SMILE]) drawFaces(head, layer);
}
