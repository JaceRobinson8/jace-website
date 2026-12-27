// Everything behind the fighters: the sky, the land and the bluff they stand on.
import { box, buildTree } from './models';
import { mix, setPixel, type Color, type Face, type Frame, type Vec3 } from './polygons';
import { scatter } from './scatter';
import { drawFaces, FULL_SIZE, scaleOf, type Palette, type View } from './view';

const WHITE: Color = [255, 255, 255];
const GRASS: Color = [72, 160, 64];
const GRASS_DARK: Color = [48, 128, 56];
const EARTH: Color = [152, 104, 64];
const CLIFF: Color = [216, 136, 72];

/** Height of the ground the fighters stand on. */
export const STAGE_TOP = 1.3;

/** Puffs that make up the clouds: center, then radius, in pixels. */
const PUFFS = [
  [6, 30, 9],
  [20, 23, 13],
  [37, 27, 10],
  [146, 32, 9],
  [160, 25, 13],
  [177, 29, 11],
  [192, 34, 7],
  [322, 32, 10],
  [339, 24, 14],
  [357, 28, 11],
  [371, 34, 7],
] as const;

function drawSky(frame: Frame, palette: Palette, ticks: number): void {
  const scale = scaleOf(frame);
  const horizonRow = frame.height / 2 - 4 * scale;
  for (let y = 0; y < frame.height; y++) {
    const color = mix(palette.skyTop, palette.horizon, Math.min(1, y / horizonRow));
    for (let x = 0; x < frame.width; x++) setPixel(frame, x, y, color);
  }
  // Paint every puff's shaded underside before any of the bright tops, so they join up.
  const puffs = PUFFS.map(([x, y, radius]) => ({
    x: frame.width / 2 + (x - FULL_SIZE.width / 2 + ticks * 0.04) * scale,
    y: frame.height / 2 + (y - FULL_SIZE.height / 2) * scale,
    radius: Math.round(radius * scale),
  }));
  for (const puff of puffs) drawPuff(frame, { ...puff, y: puff.y + 3 * scale }, palette.cloudShade);
  for (const puff of puffs) {
    drawPuff(frame, { ...puff, radius: puff.radius - 1 }, palette.cloud);
  }
}

/** A filled circle with a flattened base. It wraps around as the clouds drift. */
function drawPuff(
  frame: Frame,
  { x, y, radius }: { x: number; y: number; radius: number },
  color: Color,
): void {
  for (let row = -radius; row <= radius * 0.5; row++) {
    const half = Math.floor(Math.sqrt(radius ** 2 - row ** 2));
    for (let column = -half; column <= half; column++) {
      const wrapped = (Math.round(x) + column + frame.width) % frame.width;
      setPixel(frame, wrapped, Math.max(0, Math.round(y + row)), color);
    }
  }
}

/** A checkerboard of flat tiles. */
function tiles(columns: number, rows: number, make: (i: number, j: number) => Face[]): Face[] {
  return Array.from({ length: columns * rows }, (_, index) =>
    make(index % columns, Math.floor(index / columns)),
  ).flat();
}

/** A flat square, centered on a point. */
function tile({ x, y, z }: Vec3, size: number, color: Color): Face[] {
  const half = size / 2;
  const a = { x: x - half, y, z: z - half };
  const b = { x: x - half, y, z: z + half };
  const c = { x: x + half, y, z: z + half };
  const d = { x: x + half, y, z: z - half };
  return [
    { points: [a, b, c], color },
    { points: [a, c, d], color },
  ];
}

/** Uneven greens that read as grass from a distance. */
function grassColor(i: number, j: number): Color {
  return mix(GRASS, GRASS_DARK, scatter(i, j));
}

const GROUND: Face[] = tiles(24, 15, (i, j) =>
  tile({ x: (i - 11.5) * 2.6, y: 0, z: j * 2.6 - 4 }, 2.6, grassColor(i, j)),
);

/** The battle is on a grassy bluff with bare earth at the front. */
const STAGE_FRONT = -1.9;
const STAGE_WIDTH = 16;

const STAGE_WALLS: Face[] = tiles(20, 3, (i, j) =>
  box({
    at: [(i - 9.5) * 0.8, (j * STAGE_TOP) / 3, STAGE_FRONT + 0.4],
    size: [0.8, STAGE_TOP / 3, 0.8],
    // Lighter toward the top, like layers of soil.
    color: mix(EARTH, [96, 64, 48], (2 - j) * 0.22 + scatter(i, j) * 0.22),
  }),
);

const STAGE_FLOOR: Face[] = tiles(40, 14, (i, j) =>
  tile(
    { x: (i + 0.5) * 0.4 - STAGE_WIDTH / 2, y: STAGE_TOP, z: STAGE_FRONT + (j + 0.5) * 0.4 },
    0.4,
    mix(grassColor(i, j + 40), [160, 216, 88], j === 0 ? 0.5 : 0.12),
  ),
);

/** Brown cliffs with grass on top. */
const CLIFFS: Face[] = [
  [-19, 25, 10, 2],
  [-11, 28, 9, 3.4],
  [-3.5, 30, 8, 1.7],
  [4, 27, 8, 2.4],
  [12, 30, 11, 3.7],
  [21, 25, 9, 2.2],
].flatMap(([x = 0, z = 0, width = 0, height = 0], i) => [
  ...box({
    at: [x, 0, z],
    size: [width, height * 0.55, 5],
    color: mix(CLIFF, EARTH, 0.6),
    taper: 0.94,
  }),
  ...box({
    at: [x, height * 0.55, z],
    size: [width * 0.94, height * 0.45, 4.7],
    color: mix(CLIFF, WHITE, (i % 3) * 0.06),
    taper: 0.9,
  }),
  ...box({ at: [x, height, z], size: [width * 0.88, 0.45, 4.5], color: GRASS, taper: 0.9 }),
]);

const TREES: Face[][] = [
  [-12.5, 18, 1.5],
  [-10, 20, 1.4],
  [-7.4, 17, 1.5],
  [-0.9, 19, 1.3],
  [1.4, 17, 1.5],
  [3.4, 19, 1.3],
  [9.4, 17, 1.5],
  [12, 19, 1.4],
  [-7.4, 9, 1.35],
  [7.7, 9.5, 1.4],
]
  .sort(([, first = 0], [, second = 0]) => second - first)
  .map(([x = 0, z = 0, size = 0]) => buildTree(x, z, size));

/** Everything behind the fighters. Each layer is in front of the one before it. */
export function drawBackdrop(view: View, ticks: number): void {
  drawSky(view.frame, view.palette, ticks);
  drawFaces(view, GROUND);
  drawFaces(view, CLIFFS);
  for (const tree of TREES) drawFaces(view, tree);
  drawFaces(view, STAGE_WALLS);
  drawFaces(view, STAGE_FLOOR);
}

/** A backdrop with a still camera, for sharing between many small scenes. */
export function createBackdrop(frame: Frame, palette: Palette): Frame {
  drawBackdrop({ frame, palette, sway: (point) => point }, 0);
  return frame;
}
