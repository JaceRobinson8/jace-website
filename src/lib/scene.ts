// Draws one battle, at any size: the fighters, their shots, and the numbers above them.
import { FULL_HEALTH, isOver, TURNS, type Actor, type Side } from './battle';
import { drawLabel, drawRect } from './font';
import { box, MODELS, paint, transform } from './models';
import {
  copyInto,
  mix,
  project,
  rotateY,
  tint,
  type Color,
  type Face,
  type Frame,
  type Vec3,
} from './polygons';
import { drawBackdrop, STAGE_TOP } from './scenery';
import { TICKS_PER_SECOND, winner, type Showcase } from './simulation';
import { cameraFor, drawFaces, scaleOf, type Palette, type View } from './view';

const WHITE: Color = [255, 255, 255];
const HEAL: Color = [120, 240, 144];
const BLAST: Color = [255, 224, 96];
const LASER: Color = [255, 80, 80];

/** Damage is shown multiplied by this, because big numbers are more fun. */
const DAMAGE_SCALE = 37;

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

/** Draw a battle. Without a ready-made backdrop, the camera sways and the clouds drift. */
export function drawScene(
  frame: Frame,
  { showcase, ticks }: { showcase: Showcase; ticks: number },
  palette: Palette,
  backdrop: Frame | null,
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
