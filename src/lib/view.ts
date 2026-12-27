// How the 3D world is seen: the colors of day and night, the camera, light and fog.
import { transform } from './models';
import {
  fillTriangle,
  mix,
  normal,
  project,
  type Camera,
  type Color,
  type Face,
  type Frame,
  type Vec3,
} from './polygons';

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
export const FULL_SIZE = { width: 384, height: 160 };
const FOCAL_LENGTH = 350;
const CAMERA_POSITION: Vec3 = { x: 0, y: 3.9, z: -9.6 };

/** How large the fighters are drawn in a frame, compared with full size. */
export function scaleOf({ width, height }: { width: number; height: number }): number {
  return Math.min(width / FULL_SIZE.width, height / FULL_SIZE.height);
}

export function cameraFor(frame: Frame): Camera {
  return { position: CAMERA_POSITION, pitch: 0.17, focalLength: FOCAL_LENGTH * scaleOf(frame) };
}

const LIGHT: Vec3 = { x: 0.22, y: 0.62, z: -0.75 };
const FOG_START = 22;
const FOG_END = 70;

function shade(face: Face, depth: number, palette: Palette): Color {
  const { x, y, z } = normal(face);
  const brightness = Math.max(0, x * LIGHT.x + y * LIGHT.y + z * LIGHT.z);
  const lamp = mix(palette.shadow, palette.light, brightness);
  const [red, green, blue] = face.color;
  const lit: Color = [(red * lamp[0]) / 255, (green * lamp[1]) / 255, (blue * lamp[2]) / 255];
  const fog = Math.max(0, Math.min(1, (depth - FOG_START) / (FOG_END - FOG_START)));
  return mix(lit, palette.horizon, fog);
}

export interface View {
  frame: Frame;
  palette: Palette;
  /** Turns the whole world a little, to show off that it is 3D. */
  sway: (point: Vec3) => Vec3;
}

/** Draw faces from far to near, so that closer ones cover the ones behind them. */
export function drawFaces({ frame, palette, sway }: View, faces: readonly Face[]): void {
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
