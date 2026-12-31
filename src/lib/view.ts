// How the 3D world is seen: the colors, camera, light and fog.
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

/** Colors shared by the whole scene. `satisfies` checks each one without hiding its name. */
export const COLORS = {
  skyTop: [32, 104, 224],
  horizon: [136, 200, 248],
  cloud: [255, 255, 255],
  cloudShade: [200, 224, 248],
  /** Color of the sunlight; full white leaves colors unchanged. */
  light: [255, 252, 240],
  shadow: [132, 128, 168],
  /** Team colors, matching the bars of the chart. */
  party: [37, 125, 224],
  robot: [236, 70, 71],
} satisfies Record<string, Color>;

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

function shade(face: Face, depth: number): Color {
  const { x, y, z } = normal(face);
  const brightness = Math.max(0, x * LIGHT.x + y * LIGHT.y + z * LIGHT.z);
  const lamp = mix(COLORS.shadow, COLORS.light, brightness);
  const [red, green, blue] = face.color;
  const lit: Color = [(red * lamp[0]) / 255, (green * lamp[1]) / 255, (blue * lamp[2]) / 255];
  const fog = Math.max(0, Math.min(1, (depth - FOG_START) / (FOG_END - FOG_START)));
  return mix(lit, COLORS.horizon, fog);
}

export interface View {
  frame: Frame;
  /** Turns the whole world a little, to show off that it is 3D. */
  sway: (point: Vec3) => Vec3;
  /** Defaults to the camera that watches the battle. */
  camera?: Camera;
}

/** Draw faces from far to near, so that closer ones cover the ones behind them. */
export function drawFaces(
  { frame, sway, camera = cameraFor(frame) }: View,
  faces: readonly Face[],
): void {
  const visible = transform(faces, sway).flatMap((face) => {
    const [a, b, c] = face.points.map((point) => project(point, camera, frame));
    if (!a || !b || !c) return [];
    return [{ face, corners: [a, b, c] as const, depth: (a.depth + b.depth + c.depth) / 3 }];
  });
  visible.sort((first, second) => second.depth - first.depth);
  for (const { face, corners, depth } of visible) {
    fillTriangle(frame, corners, shade(face, depth));
  }
}
