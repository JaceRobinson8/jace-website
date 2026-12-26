// A tiny software 3D renderer that copies the quirks of PlayStation 1 graphics:
// flat-shaded triangles, corners snapped to whole pixels, and dithered 15-bit color.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Color = readonly [red: number, green: number, blue: number];

/** One triangle. Its corners run clockwise when seen from the visible side. */
export interface Face {
  points: readonly [Vec3, Vec3, Vec3];
  color: Color;
}

export interface Frame {
  width: number;
  height: number;
  /** Red, green, blue and alpha for each pixel, row by row. */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

export interface Camera {
  position: Vec3;
  /** Downward tilt, in radians. */
  pitch: number;
  /** Zoom, in pixels. */
  focalLength: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  depth: number;
}

const NEAR = 0.5;

// Ordered (Bayer) dithering: a repeating pattern of tiny brightness offsets that
// hides the banding caused by having only 32 levels per color channel.
const DITHER = [-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2];

export function createFrame(width: number, height: number): Frame {
  return { width, height, pixels: new Uint8ClampedArray(width * height * 4) };
}

export function mix(from: Color, to: Color, amount: number): Color {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

export function setPixel(frame: Frame, x: number, y: number, color: Color): void {
  const offset = DITHER[(y % 4) * 4 + (x % 4)] ?? 0;
  const index = (y * frame.width + x) * 4;
  // `& 0xf8` drops the lowest 3 bits, leaving 5 bits per channel.
  frame.pixels[index] = clampByte(color[0] + offset) & 0xf8;
  frame.pixels[index + 1] = clampByte(color[1] + offset) & 0xf8;
  frame.pixels[index + 2] = clampByte(color[2] + offset) & 0xf8;
  frame.pixels[index + 3] = 255;
}

/** Copy a small frame onto a larger one, with its top left corner at (x, y). */
export function copyInto(target: Frame, source: Frame, x: number, y: number): void {
  const rowLength = source.width * 4;
  for (let row = 0; row < source.height; row++) {
    const pixels = source.pixels.subarray(row * rowLength, (row + 1) * rowLength);
    target.pixels.set(pixels, ((y + row) * target.width + x) * 4);
  }
}

/** Blend the whole frame toward one color. */
export function tint(frame: Frame, color: Color, amount: number): void {
  const { pixels, width } = frame;
  for (let i = 0; i < width * frame.height; i++) {
    const at = i * 4;
    const current: Color = [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0];
    setPixel(frame, i % width, Math.floor(i / width), mix(current, color, amount));
  }
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, value));
}

/** Find where a 3D point lands on screen, or `null` if it is behind the camera. */
export function project(point: Vec3, camera: Camera, frame: Frame): ScreenPoint | null {
  const x = point.x - camera.position.x;
  const y = point.y - camera.position.y;
  const z = point.z - camera.position.z;
  const sin = Math.sin(camera.pitch);
  const cos = Math.cos(camera.pitch);
  const depth = z * cos - y * sin;
  if (depth < NEAR) return null;

  const scale = camera.focalLength / depth;
  // Rounding is what makes PS1 models wobble: corners jump between whole pixels.
  return {
    x: Math.round(frame.width / 2 + x * scale),
    y: Math.round(frame.height / 2 - (y * cos + z * sin) * scale),
    depth,
  };
}

/** Which side of the line a→b a point is on; positive means the right-hand side. */
function side(a: ScreenPoint, b: ScreenPoint, x: number, y: number): number {
  return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
}

type ScreenTriangle = readonly [ScreenPoint, ScreenPoint, ScreenPoint];

export function fillTriangle(frame: Frame, [a, b, c]: ScreenTriangle, color: Color): void {
  // Zero or negative area means the triangle is edge-on or facing away.
  if (side(a, b, c.x, c.y) <= 0) return;

  const left = Math.max(0, Math.min(a.x, b.x, c.x));
  const right = Math.min(frame.width - 1, Math.max(a.x, b.x, c.x));
  const top = Math.max(0, Math.min(a.y, b.y, c.y));
  const bottom = Math.min(frame.height - 1, Math.max(a.y, b.y, c.y));

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const inside = side(a, b, x, y) >= 0 && side(b, c, x, y) >= 0 && side(c, a, x, y) >= 0;
      if (inside) setPixel(frame, x, y, color);
    }
  }
}

/** The direction a face points, as a vector of length 1. */
export function normal({ points: [a, b, c] }: Face): Vec3 {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const x = u.y * v.z - u.z * v.y;
  const y = u.z * v.x - u.x * v.z;
  const z = u.x * v.y - u.y * v.x;
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

export function rotateY(angle: number): (point: Vec3) => Vec3 {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return ({ x, y, z }) => ({ x: x * cos - z * sin, y, z: x * sin + z * cos });
}
