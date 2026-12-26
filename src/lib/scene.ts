// Draws the sampled island: a 3D histogram rising out of the sea.
import {
  fillTriangle,
  mix,
  normal,
  project,
  rotateY,
  setPixel,
  type Camera,
  type Color,
  type Face,
  type Frame,
  type Vec3,
} from './polygons';
import {
  CELL_SIZE,
  columnHeight,
  GRID,
  TICKS_PER_SECOND,
  type FallingBlock,
  type Simulation,
} from './simulation';

export interface Palette {
  skyTop: Color;
  horizon: Color;
  sea: Color;
  /** Color of the sunlight or moonlight; full white leaves colors unchanged. */
  light: Color;
  shadow: Color;
}

export const DAY: Palette = {
  skyTop: [40, 112, 216],
  horizon: [184, 224, 240],
  sea: [32, 120, 192],
  light: [255, 250, 232],
  shadow: [104, 112, 152],
};

export const NIGHT: Palette = {
  skyTop: [8, 8, 40],
  horizon: [56, 88, 136],
  sea: [16, 48, 104],
  light: [152, 176, 232],
  shadow: [40, 48, 104],
};

const CAMERA: Camera = { position: { x: 0, y: 5, z: -9.5 }, pitch: 0.4, focalLength: 235 };
const LIGHT: Vec3 = { x: -0.5, y: 0.75, z: -0.43 };
const FOG_START = 11;
const FOG_END = 26;

const SAND: Color = [240, 216, 152];
const GRASS: Color = [96, 184, 72];
const ROCK: Color = [168, 144, 120];
const SNOW: Color = [248, 248, 255];
const FALLING: Color = [248, 184, 40];
const FALLING_SIZE = 0.24;

function groundColor(height: number): Color {
  if (height > 2.2) return SNOW;
  if (height > 1.25) return ROCK;
  return height > 0.38 ? GRASS : SAND;
}

/** Make a square grid of triangles, two for each cell. */
function grid(cells: number, size: number, makeFace: (points: Face['points']) => Face): Face[] {
  const half = (cells * size) / 2;
  const point = (i: number, j: number): Vec3 => ({ x: i * size - half, y: 0, z: j * size - half });
  return Array.from({ length: cells * cells }, (_, index): Face[] => {
    const i = index % cells;
    const j = Math.floor(index / cells);
    const [a, b, c, d] = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)];
    return [makeFace([a, b, c]), makeFace([a, c, d])];
  }).flat();
}

function buildSea(time: number, color: Color): Face[] {
  return grid(22, 2, (points) => {
    const { x, z } = points[1];
    const swell = Math.sin(x * 1.7 + points[2].x + z * 0.9 + time * 0.9);
    return { points, color: mix(color, [255, 255, 255], 0.07 + swell * 0.07) };
  });
}

function drawSky(frame: Frame, palette: Palette): void {
  const horizonRow = frame.height * 0.42;
  for (let y = 0; y < frame.height; y++) {
    const color = mix(palette.skyTop, palette.horizon, Math.min(1, y / horizonRow));
    for (let x = 0; x < frame.width; x++) setPixel(frame, x, y, color);
  }
}

function shade(face: Face, depth: number, palette: Palette): Color {
  const { x, y, z } = normal(face);
  const brightness = Math.max(0, x * LIGHT.x + y * LIGHT.y + z * LIGHT.z);
  const lamp = mix(palette.shadow, palette.light, brightness);
  const [red, green, blue] = face.color;
  const lit: Color = [(red * lamp[0]) / 255, (green * lamp[1]) / 255, (blue * lamp[2]) / 255];
  const fog = Math.max(0, Math.min(1, (depth - FOG_START) / (FOG_END - FOG_START)));
  return mix(lit, palette.horizon, fog);
}

function drawFace(frame: Frame, face: Face, palette: Palette): void {
  const [a, b, c] = face.points.map((point) => project(point, CAMERA, frame));
  if (!a || !b || !c) return;
  fillTriangle(frame, [a, b, c], shade(face, (a.depth + b.depth + c.depth) / 3, palette));
}

/** The four ground corners of a column, clockwise from above, after turning the island. */
type Footprint = readonly [Vec3, Vec3, Vec3, Vec3];

interface Column {
  footprint: Footprint;
  /** Height of the neighbor on each side; anything lower than that is hidden. */
  neighbors: readonly [number, number, number, number];
  bottom: number;
  top: number;
  color: Color;
}

function columnFaces({ footprint, neighbors, bottom, top, color }: Column): Face[] {
  const at = ({ x, z }: Vec3, y: number): Vec3 => ({ x, y, z });
  const [a, b, c, d] = footprint;
  const sides = [
    [b, a, neighbors[0]],
    [c, b, neighbors[1]],
    [d, c, neighbors[2]],
    [a, d, neighbors[3]],
  ] as const;

  const walls = sides.flatMap(([left, right, neighbor]): Face[] => {
    const low = Math.max(bottom, neighbor);
    if (low >= top) return [];
    return [
      { points: [at(left, low), at(left, top), at(right, top)], color },
      { points: [at(left, low), at(right, top), at(right, low)], color },
    ];
  });
  return [
    ...walls,
    { points: [at(a, top), at(b, top), at(c, top)], color },
    { points: [at(a, top), at(c, top), at(d, top)], color },
  ];
}

function footprintOf(cell: number, turn: (point: Vec3) => Vec3): Footprint {
  const corner = (i: number, j: number): Vec3 =>
    turn({ x: (i - GRID / 2) * CELL_SIZE, y: 0, z: (j - GRID / 2) * CELL_SIZE });
  const i = cell % GRID;
  const j = Math.floor(cell / GRID);
  return [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
}

function landFaces({ tally }: Simulation, cell: number, footprint: Footprint): Face[] {
  const top = columnHeight(tally, cell);
  if (top === 0) return [];
  const i = cell % GRID;
  // The island never reaches the edge of the grid, so wrapping around at the sides is harmless.
  const neighbors = [
    columnHeight(tally, cell - 1),
    columnHeight(tally, cell + GRID),
    columnHeight(tally, cell + 1),
    columnHeight(tally, cell - GRID),
  ] as const;
  // A faint checkerboard keeps neighboring columns apart on flat ground.
  const isDark = (i + Math.floor(cell / GRID)) % 2 === 0;
  const color = mix(groundColor(top), [0, 0, 0], isDark ? 0.08 : 0);
  return columnFaces({ footprint, neighbors, bottom: 0, top, color });
}

function fallingFaces({ y }: FallingBlock, footprint: Footprint): Face[] {
  const neighbors = [0, 0, 0, 0] as const;
  return columnFaces({ footprint, neighbors, bottom: y, top: y + FALLING_SIZE, color: FALLING });
}

function drawIsland(frame: Frame, simulation: Simulation, palette: Palette): void {
  const turn = rotateY((simulation.ticks / TICKS_PER_SECOND) * 0.12);
  const columns = simulation.tally.counts.map((_, cell) => {
    const footprint = footprintOf(cell, turn);
    const [a, , c] = footprint;
    const middle = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
    const distance = Math.hypot(middle.x - CAMERA.position.x, middle.z - CAMERA.position.z);
    return { cell, footprint, distance };
  });

  // Draw from far to near, so that closer columns cover the ones behind them.
  columns.sort((first, second) => second.distance - first.distance);
  for (const { cell, footprint } of columns) {
    const blocks = simulation.falling.filter((block) => block.cell === cell);
    const faces = [
      ...landFaces(simulation, cell, footprint),
      ...blocks.flatMap((block) => fallingFaces(block, footprint)),
    ];
    for (const face of faces) drawFace(frame, face, palette);
  }
}

export function drawScene(frame: Frame, simulation: Simulation, palette: Palette): void {
  drawSky(frame, palette);
  // The sea is flat, so its triangles can't cover each other and need no sorting.
  const sea = buildSea(simulation.ticks / TICKS_PER_SECOND, palette.sea);
  for (const face of sea) drawFace(frame, face, palette);
  drawIsland(frame, simulation, palette);
}
