// Draws one battle, at any size.
import { FULL_HEALTH, isOver, TURNS, type Actor, type Side } from './battle';
import { drawLabel, drawRect } from './font';
import { box, buildTree, MODELS, paint, transform } from './models';
import {
  copyInto,
  fillTriangle,
  mix,
  normal,
  project,
  rotateY,
  setPixel,
  tint,
  type Camera,
  type Color,
  type Face,
  type Frame,
  type Vec3,
} from './polygons';
import { TICKS_PER_SECOND, winner, type Showcase } from './simulation';

export interface Palette {
  skyTop: Color;
  horizon: Color;
  cloud: Color;
  cloudShade: Color;
  /** Color of the sunlight or moonlight; full white leaves colors unchanged. */
  light: Color;
  shadow: Color;
  /** Team colors, matching the bars of the chart. */
  party: Color;
  robot: Color;
}

export const DAY: Palette = {
  skyTop: [32, 104, 224],
  horizon: [136, 200, 248],
  cloud: [255, 255, 255],
  cloudShade: [200, 224, 248],
  light: [255, 252, 240],
  shadow: [132, 128, 168],
  party: [37, 125, 224],
  robot: [236, 70, 71],
};

export const NIGHT: Palette = {
  skyTop: [8, 8, 48],
  horizon: [56, 72, 144],
  cloud: [104, 112, 176],
  cloudShade: [72, 80, 144],
  light: [176, 192, 248],
  shadow: [64, 68, 136],
  party: [51, 140, 237],
  robot: [235, 98, 99],
};

/** Sizes in pixels are for a scene this big, and scale to fit frames of other shapes. */
const FULL_SIZE = { width: 384, height: 160 };
const FOCAL_LENGTH = 350;
const CAMERA_POSITION: Vec3 = { x: 0, y: 3.9, z: -9.6 };

/** How large the fighters are drawn in a frame, compared with full size. */
export function scaleOf({ width, height }: { width: number; height: number }): number {
  return Math.min(width / FULL_SIZE.width, height / FULL_SIZE.height);
}

function cameraFor(frame: Frame): Camera {
  return { position: CAMERA_POSITION, pitch: 0.17, focalLength: FOCAL_LENGTH * scaleOf(frame) };
}

const LIGHT: Vec3 = { x: 0.22, y: 0.62, z: -0.75 };
const FOG_START = 22;
const FOG_END = 70;

const WHITE: Color = [255, 255, 255];
const GRASS: Color = [72, 160, 64];
const GRASS_DARK: Color = [48, 128, 56];
const EARTH: Color = [152, 104, 64];
const CLIFF: Color = [216, 136, 72];
const HEAL: Color = [120, 240, 144];
const BLAST: Color = [255, 224, 96];
const LASER: Color = [255, 80, 80];

/** Damage is shown multiplied by this, because big numbers are more fun. */
const DAMAGE_SCALE = 37;

const STAGE_TOP = 1.3;

interface Placement {
  x: number;
  z: number;
  /** Which way the actor faces: 1 for right, -1 for left. */
  facing: 1 | -1;
  size: number;
  /** Height at which numbers appear and shots hit. */
  height: number;
  side: Side;
}

const PLACEMENTS: Record<Actor, Placement> = {
  medic: { x: -3.75, z: 0.7, facing: 1, size: 0.92, height: 2.05, side: 'party' },
  cannon: { x: -2.6, z: 0.2, facing: 1, size: 0.92, height: 2.05, side: 'party' },
  blade: { x: -1.45, z: -0.6, facing: 1, size: 0.92, height: 2.05, side: 'party' },
  robot: { x: 2.2, z: 0.2, facing: -1, size: 0.88, height: 2.8, side: 'robot' },
};
/** From far to near, so that closer actors cover those behind them. */
const DRAW_ORDER: readonly Actor[] = ['medic', 'cannon', 'robot', 'blade'];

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

function shade(face: Face, depth: number, palette: Palette): Color {
  const { x, y, z } = normal(face);
  const brightness = Math.max(0, x * LIGHT.x + y * LIGHT.y + z * LIGHT.z);
  const lamp = mix(palette.shadow, palette.light, brightness);
  const [red, green, blue] = face.color;
  const lit: Color = [(red * lamp[0]) / 255, (green * lamp[1]) / 255, (blue * lamp[2]) / 255];
  const fog = Math.max(0, Math.min(1, (depth - FOG_START) / (FOG_END - FOG_START)));
  return mix(lit, palette.horizon, fog);
}

interface View {
  frame: Frame;
  palette: Palette;
  /** Turns the whole world a little, to show off that it is 3D. */
  sway: (point: Vec3) => Vec3;
}

/** Draw faces from far to near, so that closer ones cover the ones behind them. */
function drawFaces({ frame, palette, sway }: View, faces: readonly Face[]): void {
  const camera = cameraFor(frame);
  const visible = transform(faces, sway).flatMap((face) => {
    const [a, b, c] = face.points.map((point) => project(point, camera, frame));
    if (!a || !b || !c) return [];
    return [{ face, corners: [a, b, c] as const, depth: (a.depth + b.depth + c.depth) / 3 }];
  });
  visible.sort((first, second) => second.depth - first.depth);
  for (const { face, corners, depth } of visible) {
    fillTriangle(frame, corners, shade(face, depth, palette));
  }
}

/** A checkerboard of flat tiles. */
function tiles(columns: number, rows: number, make: (i: number, j: number) => Face[]): Face[] {
  return Array.from({ length: columns * rows }, (_, index) =>
    make(index % columns, Math.floor(index / columns)),
  ).flat();
}

/** A repeatable stand-in for a random number from 0 to 1. */
function scatter(i: number, j: number): number {
  const value = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return value - Math.floor(value);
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

/** A dark patch on the grass under someone's feet. */
function buildShadow(actor: Actor): Face[] {
  const { x, z, size } = PLACEMENTS[actor];
  const radius = (actor === 'robot' ? 1.25 : 0.48) * size;
  const edge = (index: number): Vec3 => {
    const angle = (index / 8) * Math.PI * 2;
    return { x: x + Math.cos(angle) * radius, y: STAGE_TOP, z: z + Math.sin(angle) * radius * 0.8 };
  };
  return Array.from({ length: 8 }, (_, i) => ({
    points: [{ x, y: STAGE_TOP, z }, edge(i + 1), edge(i)],
    color: [32, 80, 48],
  }));
}

function currentActor({ turn }: Showcase): Actor | undefined {
  return TURNS[turn % TURNS.length]?.actor;
}

/** The moment a hit lands, when its target flashes and jolts back. */
function isHit(side: Side, showcase: Showcase): boolean {
  const { health, outcome } = showcase;
  if (isOver(health) || outcome.target !== side || outcome.change === 0) return false;
  return Math.abs(showcase.progress - 0.6) < 0.12;
}

interface Pose {
  /** Distance moved toward the enemy. */
  forward: number;
  hop: number;
  /** Height compared with standing. */
  stretch: number;
  recolor: (color: Color) => Color;
}

function poseAfterBattle(side: Side, { health }: Showcase, time: number): Pose {
  if (health[side] === 0) {
    // The fallen squash down where they stood.
    const recolor = (color: Color) => mix(color, [64, 56, 72], 0.6);
    return { forward: 0, hop: 0, stretch: 0.35, recolor };
  }
  return { forward: 0, hop: Math.abs(Math.sin(time)) * 0.3, stretch: 1, recolor: (c) => c };
}

function poseInBattle(actor: Actor, showcase: Showcase, time: number): Pose {
  const hit = isHit(PLACEMENTS[actor].side, showcase);
  const isActing = currentActor(showcase) === actor;
  const lunge = Math.sin(Math.min(1, showcase.progress * 1.6) * Math.PI) * 0.55;
  const flash = showcase.outcome.change > 0 ? HEAL : WHITE;
  return {
    forward: (isActing ? lunge : 0) - (hit ? 0.18 : 0),
    hop: 0,
    // Gentle breathing.
    stretch: 1 + Math.sin(time * 0.6) * 0.015,
    recolor: (color) => (hit ? mix(color, flash, 0.75) : color),
  };
}

function buildActor(actor: Actor, showcase: Showcase, ticks: number): Face[] {
  const { x, z, facing, size, side } = PLACEMENTS[actor];
  // Adding `x` keeps everyone from moving in lockstep.
  const time = ticks * 0.4 + x;
  const { forward, hop, stretch, recolor } = isOver(showcase.health)
    ? poseAfterBattle(side, showcase, time)
    : poseInBattle(actor, showcase, time);

  // Everyone turns partly toward the camera. Turning, rather than mirroring, keeps the
  // triangles facing outward.
  const turn = rotateY(facing === 1 ? -0.62 : Math.PI + 0.6);
  return transform(paint(MODELS[actor], recolor), (point) => {
    const turned = turn({ x: point.x + forward, y: point.y * stretch + hop, z: point.z });
    return { x: turned.x * size + x, y: turned.y * size + STAGE_TOP, z: turned.z * size + z };
  });
}

/** `drop` is how far a shot falls on its way to the target. */
const SHOTS = {
  cannon: { size: 0.26, drop: 0, color: BLAST },
  medic: { size: 0.2, drop: 0, color: HEAL },
  robot: { size: 0.42, drop: 0.4, color: LASER },
} as const;

/** A chunky bolt that flies from the attacker to the target in the first half of the turn. */
function buildShot(showcase: Showcase): Face[] {
  const { outcome, health } = showcase;
  const actor = currentActor(showcase);
  const travel = showcase.progress * 2;
  if (!actor || actor === 'blade' || travel > 1.1) return [];
  if (outcome.change > 0 || isOver(health)) return [];

  const from = PLACEMENTS[actor];
  const to = PLACEMENTS[outcome.target === 'robot' ? 'robot' : 'cannon'];
  const start = from.x + from.facing * 0.7;
  const { size, drop, color } = SHOTS[actor];
  // Misses sail overhead.
  const miss = outcome.change === 0 ? travel * 1.4 : 0;
  const height = 0.75 + drop * (1 - travel) + miss;
  return box({
    at: [start + (to.x - start) * travel, STAGE_TOP + height, Math.min(from.z, to.z) - 0.3],
    size: [size * 1.8, size, size],
    color,
  });
}

/** Where a point above an actor's head lands on screen. */
function above(view: View, actor: Actor, lift: number) {
  const { x, z, height } = PLACEMENTS[actor];
  return project(
    view.sway({ x, y: STAGE_TOP + height + lift, z }),
    cameraFor(view.frame),
    view.frame,
  );
}

function drawHealthBar(view: View, side: Side, health: number): void {
  if (health === 0) return;
  const spot = above(view, side === 'robot' ? 'robot' : 'cannon', side === 'robot' ? 0.1 : 0.35);
  if (!spot) return;
  const scale = scaleOf(view.frame);
  const width = Math.round(48 * scale);
  const height = Math.max(1, Math.round(4 * scale));
  const x = spot.x - Math.round(width / 2);
  const portion = health / FULL_HEALTH[side];
  const outline = { x: x - 1, y: spot.y - 1, width: width + 2, height: height + 2 };
  drawRect(view.frame, outline, [16, 16, 40]);
  const fill = { x, y: spot.y, width: Math.round(width * portion), height };
  drawRect(view.frame, fill, view.palette[side]);
}

function drawDamage(view: View, { outcome, health, progress }: Showcase): void {
  const rise = progress - 0.5;
  const scale = Math.round(2 * scaleOf(view.frame));
  // There is no room for numbers in the smaller scenes.
  if (isOver(health) || rise < 0 || scale < 1) return;
  const spot = above(view, outcome.target === 'robot' ? 'robot' : 'cannon', -0.75 + rise * 0.7);
  if (!spot) return;
  const text = outcome.change === 0 ? 'MISS' : String(Math.abs(outcome.change) * DAMAGE_SCALE);
  const color = outcome.change > 0 ? HEAL : WHITE;
  drawLabel(view.frame, { text, x: spot.x, y: spot.y, color, scale });
}

/** Everything behind the fighters. Each layer is in front of the one before it. */
function drawBackdrop(view: View, ticks: number): void {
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

/** Draw a battle. Without a ready-made backdrop, the camera sways and the clouds drift. */
export function drawScene(
  frame: Frame,
  { showcase, ticks }: { showcase: Showcase; ticks: number },
  palette: Palette,
  backdrop: Frame | null = null,
): void {
  const angle = backdrop ? 0 : Math.sin((ticks / TICKS_PER_SECOND) * 0.35) * 0.07;
  const view: View = { frame, palette, sway: rotateY(angle) };
  if (backdrop) copyInto(frame, backdrop, 0, 0);
  else drawBackdrop(view, ticks);

  // Bathe the scene in the winner's color, leaving the fighters as they are.
  const side = winner(showcase.health);
  if (side) tint(frame, palette[side], 0.7);

  for (const actor of DRAW_ORDER) drawFaces(view, buildShadow(actor));
  for (const actor of DRAW_ORDER) drawFaces(view, buildActor(actor, showcase, ticks));
  drawFaces(view, buildShot(showcase));
  drawHealthBar(view, 'party', showcase.health.party);
  drawHealthBar(view, 'robot', showcase.health.robot);
  drawDamage(view, showcase);
}
