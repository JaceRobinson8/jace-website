// Draws the battle, with the bar chart of results in front of it.
import { BINS, BINS_PER_SIDE, FULL_HEALTH, isOver, TURNS, type Actor, type Side } from './battle';
import { drawLabel, drawRect } from './font';
import { box, MODELS, paint, transform } from './models';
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
import { barHeight, TICKS_PER_SECOND, type Showcase, type Simulation } from './simulation';

export interface Palette {
  skyTop: Color;
  horizon: Color;
  ground: Color;
  /** Color of the sunlight or moonlight; full white leaves colors unchanged. */
  light: Color;
  shadow: Color;
}

export const DAY: Palette = {
  skyTop: [40, 112, 216],
  horizon: [192, 224, 232],
  ground: [152, 176, 104],
  light: [255, 250, 232],
  shadow: [112, 116, 156],
};

export const NIGHT: Palette = {
  skyTop: [8, 8, 40],
  horizon: [72, 80, 136],
  ground: [48, 72, 96],
  light: [184, 196, 240],
  shadow: [60, 64, 124],
};

const CAMERA: Camera = { position: { x: 0, y: 3.9, z: -9.6 }, pitch: 0.24, focalLength: 292 };
const LIGHT: Vec3 = { x: -0.45, y: 0.7, z: -0.55 };
const FOG_START = 13;
const FOG_END = 34;

const WHITE: Color = [255, 255, 255];
const STONE: Color = [184, 168, 144];
const WIN: Color = [64, 136, 248];
const LOSS: Color = [232, 72, 64];
const HEAL: Color = [120, 240, 144];
const BLAST: Color = [255, 224, 96];
const LASER: Color = [255, 80, 80];

/** Damage is shown multiplied by this, because big numbers are more fun. */
const DAMAGE_SCALE = 37;

const STAGE_TOP = 1.3;
const BAR_WIDTH = 0.42;
const BAR_Z = -2.5;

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
  medic: { x: -3.7, z: 0.9, facing: 1, size: 1.2, height: 1.75, side: 'party' },
  cannon: { x: -2.65, z: 0.1, facing: 1, size: 1.2, height: 1.75, side: 'party' },
  blade: { x: -1.5, z: -0.7, facing: 1, size: 1.2, height: 1.75, side: 'party' },
  robot: { x: 2.1, z: 0.2, facing: -1, size: 0.92, height: 2.9, side: 'robot' },
};
/** From far to near, so that closer actors cover those behind them. */
const DRAW_ORDER: readonly Actor[] = ['medic', 'cannon', 'robot', 'blade'];

function drawSky(frame: Frame, palette: Palette): void {
  const horizonRow = frame.height * 0.3;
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

interface View {
  frame: Frame;
  palette: Palette;
  /** Turns the whole world a little, to show off that it is 3D. */
  sway: (point: Vec3) => Vec3;
}

/** Draw faces from far to near, so that closer ones cover the ones behind them. */
function drawFaces({ frame, palette, sway }: View, faces: readonly Face[]): void {
  const visible = transform(faces, sway).flatMap((face) => {
    const [a, b, c] = face.points.map((point) => project(point, CAMERA, frame));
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

function buildGround(color: Color): Face[] {
  return tiles(16, 13, (i, j) =>
    box({
      at: [(i - 7.5) * 3, 0, j * 3 - 5],
      size: [3, 0, 3],
      color: mix(color, WHITE, ((i * 7 + j * 5) % 4) * 0.05),
    }),
  );
}

const STAGE_COLUMNS = 9;
const TILE = 1.05;

function stageColor(i: number, j: number): Color {
  return mix(STONE, [120, 100, 96], (i + j) % 2 === 0 ? 0.35 : 0);
}

const STAGE_WALLS: Face[] = tiles(STAGE_COLUMNS, 1, (i) =>
  box({ at: [(i - 4) * TILE, 0, -1.35], size: [TILE, STAGE_TOP, TILE], color: stageColor(i, 0) }),
);

const STAGE_FLOOR: Face[] = tiles(STAGE_COLUMNS, 4, (i, j) =>
  box({
    at: [(i - 4) * TILE, STAGE_TOP, j * TILE - 1.35],
    size: [TILE, 0, TILE],
    color: stageColor(i, j),
  }),
);

/** Ruined towers in the distance. */
const RUINS: Face[] = [
  [-9, 12, 3.4],
  [-6.2, 15, 5.2],
  [-3.4, 13, 2.2],
  [0.6, 17, 4.2],
  [4.6, 14, 2.6],
  [7.6, 16, 5.6],
  [10.4, 12, 3],
].flatMap(([x = 0, z = 0, height = 0]) => [
  ...box({ at: [x, 0, z], size: [1.7, height, 1.7], color: STONE, taper: 0.8 }),
  ...box({ at: [x, height, z], size: [1.8, 0.4, 1.8], color: [152, 128, 120] }),
]);

/** How far through the current turn we are, from 0 to 1. The hit lands halfway. */
function progress({ elapsed, duration }: Showcase): number {
  return elapsed / duration;
}

function currentActor({ turn }: Showcase): Actor | undefined {
  return TURNS[turn % TURNS.length]?.actor;
}

/** The moment a hit lands, when its target flashes and jolts back. */
function isHit(side: Side, showcase: Showcase): boolean {
  const { health, outcome } = showcase;
  if (isOver(health) || outcome.target !== side || outcome.change === 0) return false;
  return Math.abs(progress(showcase) - 0.6) < 0.12;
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
  const lunge = Math.sin(Math.min(1, progress(showcase) * 1.6) * Math.PI) * 0.55;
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
  const turn = rotateY(facing === 1 ? -0.4 : Math.PI + 0.6);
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
  const travel = progress(showcase) * 2;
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

function barX(bin: number): number {
  // A small gap separates the two sides.
  return (bin - (BINS - 1) / 2) * BAR_WIDTH + (bin < BINS_PER_SIDE ? -0.08 : 0.08);
}

function buildChart({ tally, falling }: Simulation): Face[][] {
  const bars = Array.from({ length: BINS }, (_, bin) => {
    const height = Math.max(0.03, barHeight(tally, bin));
    const color = bin < BINS_PER_SIDE ? LOSS : WIN;
    return box({
      at: [barX(bin), 0, BAR_Z],
      size: [BAR_WIDTH * 0.92, height, BAR_WIDTH],
      color: mix(color, WHITE, bin % 2 === 0 ? 0.14 : 0),
    });
  });
  const blocks = falling.map(({ bin, y }) =>
    box({
      at: [barX(bin), y, BAR_Z],
      size: [BAR_WIDTH * 0.92, 0.17, BAR_WIDTH],
      color: mix(bin < BINS_PER_SIDE ? LOSS : WIN, WHITE, 0.45),
    }),
  );
  return [...bars, ...blocks];
}

/** Where a point above an actor's head lands on screen. */
function above(view: View, actor: Actor, lift: number) {
  const { x, z, height } = PLACEMENTS[actor];
  return project(view.sway({ x, y: STAGE_TOP + height + lift, z }), CAMERA, view.frame);
}

function drawHealthBar(view: View, side: Side, health: number): void {
  const spot = above(view, side === 'robot' ? 'robot' : 'cannon', side === 'robot' ? 0.1 : 0.35);
  if (!spot) return;
  const width = 48;
  const x = spot.x - width / 2;
  const portion = health / FULL_HEALTH[side];
  const color: Color = portion > 0.3 ? [88, 224, 104] : [255, 176, 40];
  drawRect(view.frame, { x: x - 1, y: spot.y - 1, width: width + 2, height: 5 }, [16, 16, 40]);
  drawRect(view.frame, { x, y: spot.y, width: Math.round(width * portion), height: 3 }, color);
}

function drawDamage(view: View, showcase: Showcase): void {
  const { outcome, health } = showcase;
  const rise = progress(showcase) - 0.5;
  if (isOver(health) || rise < 0) return;
  const spot = above(view, outcome.target === 'robot' ? 'robot' : 'cannon', -0.75 + rise * 0.7);
  if (!spot) return;
  const text = outcome.change === 0 ? 'MISS' : String(Math.abs(outcome.change) * DAMAGE_SCALE);
  drawLabel(view.frame, { text, x: spot.x, y: spot.y, color: outcome.change > 0 ? HEAL : WHITE });
}

export function drawScene(frame: Frame, simulation: Simulation, palette: Palette): void {
  const { showcase, ticks } = simulation;
  const angle = Math.sin((ticks / TICKS_PER_SECOND) * 0.35) * 0.07;
  const view: View = { frame, palette, sway: rotateY(angle) };

  // Each layer is in front of the one before it.
  drawSky(frame, palette);
  drawFaces(view, buildGround(palette.ground));
  drawFaces(view, RUINS);
  drawFaces(view, STAGE_WALLS);
  drawFaces(view, STAGE_FLOOR);
  for (const actor of DRAW_ORDER) drawFaces(view, buildActor(actor, showcase, ticks));
  drawFaces(view, buildShot(showcase));
  drawHealthBar(view, 'party', showcase.health.party);
  drawHealthBar(view, 'robot', showcase.health.robot);
  drawDamage(view, showcase);
  for (const block of buildChart(simulation)) drawFaces(view, block);
}
