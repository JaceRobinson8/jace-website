// Splits the screen into one tile per battle. Early on each tile is a small 3D scene. Later
// they are too small for that, and become meters that fill with the winner's color.
import { FULL_HEALTH, type Health, type Side } from './battle';
import { drawLabel, drawRect } from './font';
import { copyInto, createFrame, mix, type Color, type Frame } from './polygons';
import { drawScene } from './scene';
import { createBackdrop } from './scenery';
import {
  hasEnded,
  showcaseAt,
  showResult,
  turnsPlayed,
  winner,
  type Showcase,
  type Simulation,
} from './simulation';
import { scaleOf, type Palette } from './view';

const BACKGROUND: Color = [16, 16, 40];
const WHITE: Color = [255, 255, 255];
const MAX_ROWS = 32;
/** Tiles where the fighters would be smaller than this are drawn as meters. */
const MIN_SCENE_SCALE = 0.25;
const MIN_LABEL_WIDTH = 48;

interface Grid {
  columns: number;
  rows: number;
}

interface Size {
  width: number;
  height: number;
}

/**
 * The number of tiles doubles each round, by splitting them across and down in turn. Wide
 * frames are split across first and tall ones down first, which leaves the most room.
 */
export function gridFor(round: number, frame: Size): Grid {
  const isTall = frame.height > frame.width / 2;
  const halvings = isTall ? Math.ceil(round / 2) : Math.floor(round / 2);
  const rows = Math.min(MAX_ROWS, 2 ** halvings);
  return { columns: 2 ** round / rows, rows };
}

function hasScene(tile: Size): boolean {
  return scaleOf(tile) >= MIN_SCENE_SCALE;
}

interface Tile extends Size {
  x: number;
  y: number;
}

/** What is already on the canvas, so that finished battles are only drawn once. */
interface Painted {
  simulation: Simulation;
  round: number;
  palette: Palette;
  done: Set<number>;
  backdrop: Frame | null;
}

/** Returns a function that draws the current moment of a simulation onto `frame`. */
export function createArena(frame: Frame): (simulation: Simulation, palette: Palette) => void {
  let painted: Painted | null = null;

  return (simulation, palette) => {
    if (!painted || !isCurrent(painted, simulation, palette)) {
      painted = startPainting(frame, simulation, palette);
    }
    drawTiles(frame, simulation, painted);
  };
}

function isCurrent(painted: Painted, simulation: Simulation, palette: Palette): boolean {
  return (
    painted.simulation === simulation &&
    painted.round === simulation.round &&
    painted.palette === palette
  );
}

function startPainting(frame: Frame, simulation: Simulation, palette: Palette): Painted {
  const { round } = simulation;
  const { width, height } = tileAt(frame, gridFor(round, frame), 0);
  // A single battle has a moving camera, so its backdrop can't be reused.
  const isStill = round > 0 && hasScene({ width, height });
  const backdrop = isStill ? createBackdrop(createFrame(width, height), palette) : null;
  drawRect(frame, { x: 0, y: 0, width: frame.width, height: frame.height }, BACKGROUND);
  return { simulation, round, palette, done: new Set(), backdrop };
}

function tileAt(frame: Frame, { columns, rows }: Grid, index: number): Tile {
  const width = Math.floor(frame.width / columns);
  const height = Math.floor(frame.height / rows);
  return {
    x: (index % columns) * width,
    y: Math.floor(index / columns) * height,
    width,
    height,
  };
}

function drawTiles(frame: Frame, simulation: Simulation, painted: Painted): void {
  const { finished, live, round } = simulation;
  const grid = gridFor(round, frame);
  const turns = turnsPlayed(simulation);

  const drawOnce = (index: number, health: Health) => {
    if (painted.done.has(index)) return;
    drawTile(frame, tileAt(frame, grid, index), showResult(health), painted);
    // The winners of a full-screen battle keep celebrating.
    if (round > 0) painted.done.add(index);
  };

  finished.forEach((health, index) => {
    drawOnce(index, health);
  });
  live.forEach((battle, i) => {
    const index = finished.length + i;
    if (hasEnded(battle.moments.length, turns)) drawOnce(index, battle.final);
    else drawTile(frame, tileAt(frame, grid, index), showcaseAt(battle, turns), painted);
  });
}

function drawTile(frame: Frame, tile: Tile, showcase: Showcase, painted: Painted): void {
  if (hasScene(tile)) drawSceneTile(frame, tile, showcase, painted);
  else drawMeter(frame, tile, showcase.health, painted.palette);

  const side = winner(showcase.health);
  if (side && tile.width >= MIN_LABEL_WIDTH) labelWinner(frame, tile, side);
}

function drawSceneTile(frame: Frame, tile: Tile, showcase: Showcase, painted: Painted): void {
  const { palette, backdrop, simulation } = painted;
  const small = createFrame(tile.width, tile.height);
  drawScene(small, { showcase, ticks: simulation.ticks }, palette, backdrop);
  copyInto(frame, small, tile.x, tile.y);
  if (!backdrop) return;
  // Lines between the tiles.
  const { x, y, width, height } = tile;
  drawRect(frame, { x: x + width - 1, y, width: 1, height }, BACKGROUND);
  drawRect(frame, { x, y: y + height - 1, width, height: 1 }, BACKGROUND);
}

/** Blue pushes in from the left and red from the right. The winner takes the whole tile. */
function drawMeter(frame: Frame, tile: Tile, health: Health, palette: Palette): void {
  const width = tile.width - 1;
  const area = { x: tile.x, y: tile.y, width, height: tile.height - 1 };
  const side = winner(health);
  if (side) {
    drawRect(frame, area, palette[side]);
    return;
  }
  const party = Math.round((health.party / FULL_HEALTH.party) * (width / 2));
  const robot = Math.round((health.robot / FULL_HEALTH.robot) * (width / 2));
  const dim = (color: Color) => mix(color, BACKGROUND, 0.5);
  drawRect(frame, area, BACKGROUND);
  drawRect(frame, { ...area, width: party }, dim(palette.party));
  drawRect(frame, { ...area, x: tile.x + width - robot, width: robot }, dim(palette.robot));
}

function labelWinner(frame: Frame, tile: Tile, side: Side): void {
  const { x, y, width, height } = tile;
  const name = side === 'party' ? 'PARTY' : 'ROBOT';
  const size = scaleOf(tile);
  const isLarge = size >= 0.4;
  // Below the fighters' feet, or in the middle of a meter.
  const top = hasScene(tile) ? height / 2 + size * 50 : (height - 5) / 2;
  drawLabel(frame, {
    text: isLarge ? `${name} WINS` : name,
    x: x + width / 2,
    y: y + top,
    color: WHITE,
    scale: Math.max(1, Math.round(size * 3 + 0.4)),
  });
}
