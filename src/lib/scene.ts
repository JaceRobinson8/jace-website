// The low-poly island and drone on the home page.
import {
  fillTriangle,
  mix,
  normal,
  project,
  rotateY,
  setPixel,
  transform,
  type Camera,
  type Color,
  type Face,
  type Frame,
  type Vec3,
} from './polygons';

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

const CAMERA: Camera = { position: { x: 0, y: 4.1, z: -9.5 }, pitch: 0.3, focalLength: 250 };
const LIGHT: Vec3 = { x: -0.5, y: 0.75, z: -0.43 };
const FOG_START = 11;
const FOG_END = 26;

const GRASS: Color = [96, 176, 72];
const SAND: Color = [232, 208, 144];
const ROCK: Color = [168, 144, 120];
const LEAF: Color = [40, 128, 72];
const WALL: Color = [232, 224, 208];
const ROOF: Color = [216, 88, 56];
const HULL: Color = [240, 184, 40];
const METAL: Color = [136, 144, 168];
const LENS: Color = [208, 48, 48];

interface Prism {
  at: Vec3;
  sides: number;
  height: number;
  bottom: number;
  /** Radius of the top; 0 makes a cone. */
  top: number;
  color: Color;
  turn?: number;
}

/** Build a many-sided column or cone. Trees, houses and the drone are all made of these. */
export function prism({ at, sides, height, bottom, top, color, turn = 0 }: Prism): Face[] {
  const corner = (index: number, radius: number, y: number): Vec3 => {
    const angle = turn + (index / sides) * Math.PI * 2;
    return { x: at.x + Math.cos(angle) * radius, y, z: at.z + Math.sin(angle) * radius };
  };
  const roof = at.y + height;
  const middle = { x: at.x, y: roof, z: at.z };

  return Array.from({ length: sides }, (_, i): Face[] => {
    const [a, b] = [corner(i, bottom, at.y), corner(i, top, roof)];
    const [c, d] = [corner(i + 1, top, roof), corner(i + 1, bottom, at.y)];
    return [
      { points: [a, b, c], color },
      { points: [a, c, d], color },
      { points: [middle, c, b], color },
    ];
  }).flat();
}

function groundHeight(x: number, z: number): number {
  const shore = 1 - Math.hypot(x, z * 1.15) / 3.9;
  const hill = 1.9 * Math.exp(-((x + 1.5) ** 2 + (z - 0.9) ** 2) / 0.9);
  const bumps = 0.14 * Math.sin(x * 4.1 + z * 2.3);
  return Math.max(0, shore * 0.85 + (shore > 0 ? hill + bumps : 0));
}

function groundColor(height: number): Color {
  if (height > 1.15) return ROCK;
  return height > 0.2 ? GRASS : SAND;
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

function buildGround(): Face[] {
  const lift = ({ x, z }: Vec3): Vec3 => ({ x, y: groundHeight(x, z), z });
  return grid(13, 0.66, ([a, b, c]) => {
    const points = [lift(a), lift(b), lift(c)] as const;
    const height = (points[0].y + points[1].y + points[2].y) / 3;
    return { points, color: groundColor(height) };
  }).filter(({ points }) => points.some((point) => point.y > 0));
}

function buildTree(x: number, z: number): Face[] {
  const y = groundHeight(x, z) - 0.1;
  return [
    ...prism({ at: { x, y, z }, sides: 4, height: 0.4, bottom: 0.08, top: 0.08, color: ROCK }),
    ...prism({ at: { x, y: y + 0.3, z }, sides: 5, height: 0.9, bottom: 0.4, top: 0, color: LEAF }),
  ];
}

function buildHouse(x: number, z: number): Face[] {
  const y = groundHeight(x, z) - 0.15;
  const base = { sides: 4, turn: Math.PI / 4 };
  return [
    ...prism({ ...base, at: { x, y, z }, height: 0.65, bottom: 0.48, top: 0.48, color: WALL }),
    ...prism({
      ...base,
      at: { x, y: y + 0.65, z },
      height: 0.4,
      bottom: 0.62,
      top: 0,
      color: ROOF,
    }),
  ];
}

const TREES = [
  [-2.6, -0.4],
  [-0.4, 1.9],
  [0.5, 2.1],
  [2.2, 1],
  [2.5, 0.2],
  [-1.2, -1.7],
] as const;

const ISLAND: Face[] = [
  ...buildGround(),
  ...TREES.flatMap(([x, z]) => buildTree(x, z)),
  ...buildHouse(0.7, -0.9),
  ...buildHouse(1.6, -0.3),
];

function buildRotor(x: number, z: number, spin: number): Face[] {
  const blade = (from: number, to: number): Vec3 => ({ x: from, y: 0.24, z: to });
  const blades: Face[] = [
    { points: [blade(-0.55, -0.09), blade(-0.55, 0.09), blade(0.55, 0.09)], color: WALL },
    { points: [blade(-0.55, -0.09), blade(0.55, 0.09), blade(0.55, -0.09)], color: WALL },
  ];
  const turn = rotateY(spin);
  return [
    ...prism({ at: { x, y: 0, z }, sides: 5, height: 0.22, bottom: 0.13, top: 0.1, color: METAL }),
    ...transform(blades, (point) => {
      const turned = turn(point);
      return { x: turned.x + x, y: turned.y, z: turned.z + z };
    }),
  ];
}

/** One long arm; two of them crossed hold the four rotors. */
function buildArm(angle: number): Face[] {
  const bar = prism({
    at: { x: 0, y: 0, z: 0 },
    sides: 4,
    turn: Math.PI / 4,
    height: 0.1,
    bottom: 0.1,
    top: 0.1,
    color: METAL,
  });
  const turn = rotateY(angle);
  return transform(bar, ({ x, y, z }) => turn({ x: x * 17, y, z }));
}

function buildDrone(time: number): Face[] {
  const reach = 0.85;
  const spin = time * 17;
  const parts = [
    ...buildArm(Math.PI / 4),
    ...buildArm(-Math.PI / 4),
    ...prism({
      at: { x: 0, y: -0.12, z: 0 },
      sides: 6,
      height: 0.34,
      bottom: 0.46,
      top: 0.26,
      color: HULL,
    }),
    ...prism({
      at: { x: 0, y: -0.1, z: -0.4 },
      sides: 4,
      height: 0.16,
      bottom: 0.13,
      top: 0.1,
      color: LENS,
    }),
    ...buildRotor(reach, reach, spin),
    ...buildRotor(-reach, reach, -spin),
    ...buildRotor(reach, -reach, -spin),
    ...buildRotor(-reach, -reach, spin),
  ];
  const turn = rotateY(0.35 + Math.sin(time * 0.6) * 0.3);
  const lift = 2.9 + Math.sin(time * 1.4) * 0.12;
  // Tip the nose down so the rotors can be seen from the front.
  const [sin, cos] = [Math.sin(0.4), Math.cos(0.4)];
  return transform(parts, (point) => {
    const { x, y, z } = turn(point);
    return {
      x: x + 1.7 + Math.sin(time * 0.5) * 0.3,
      y: y * cos + z * sin + lift,
      z: z * cos - y * sin - 2.4,
    };
  });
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

/** Draw faces from far to near, so that closer ones cover the ones behind them. */
function drawFaces(frame: Frame, faces: Face[], palette: Palette): void {
  const visible = faces.flatMap((face) => {
    const [a, b, c] = face.points.map((point) => project(point, CAMERA, frame));
    if (!a || !b || !c) return [];
    return [{ face, corners: [a, b, c] as const, depth: (a.depth + b.depth + c.depth) / 3 }];
  });
  visible.sort((first, second) => second.depth - first.depth);
  for (const { face, corners, depth } of visible) {
    fillTriangle(frame, corners, shade(face, depth, palette));
  }
}

/** Draw the whole scene as it looks `time` seconds in. */
export function drawScene(frame: Frame, time: number, palette: Palette): void {
  drawSky(frame, palette);
  drawFaces(frame, buildSea(time, palette.sea), palette);
  drawFaces(frame, transform(ISLAND, rotateY(time * 0.12)), palette);
  drawFaces(frame, buildDrone(time), palette);
}
