// The low-poly models. Everyone faces right (+x) and stands on the origin.
import type { Color, Face, Vec3 } from './polygons';

export function transform(faces: readonly Face[], move: (point: Vec3) => Vec3): Face[] {
  return faces.map(({ points: [a, b, c], color }) => ({
    points: [move(a), move(b), move(c)],
    color,
  }));
}

export function paint(faces: readonly Face[], recolor: (color: Color) => Color): Face[] {
  return faces.map((face) => ({ ...face, color: recolor(face.color) }));
}

interface Box {
  /** Center of the base. */
  at: readonly [x: number, y: number, z: number];
  /** Width (x), height (y) and depth (z). */
  size: readonly [number, number, number];
  color: Color;
  /** Size of the top compared with the base; 0 makes a pyramid. */
  taper?: number;
  /** Slides the top along x, for a leaning shape. */
  lean?: number;
}

/** A block with a flat base. Its underside is never seen, so it is left out. */
export function box({ at: [x, y, z], size, color, taper = 1, lean = 0 }: Box): Face[] {
  const [width, height, depth] = size;
  const corner = (i: number, k: number, level: 0 | 1): Vec3 => {
    const scale = level === 1 ? taper / 2 : 0.5;
    return {
      x: x + i * width * scale + level * lean,
      y: y + level * height,
      z: z + k * depth * scale,
    };
  };
  // Corners in the order they appear going left to right around the outside.
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  const [topA, topB, topC, topD] = [
    corner(-1, -1, 1),
    corner(1, -1, 1),
    corner(1, 1, 1),
    corner(-1, 1, 1),
  ] as const;
  const walls = ring.flatMap(([i, k], index): Face[] => {
    const [nextI, nextK] = ring[(index + 1) % 4] ?? ring[0];
    const [a, b] = [corner(i, k, 0), corner(i, k, 1)];
    const [c, d] = [corner(nextI, nextK, 1), corner(nextI, nextK, 0)];
    return [
      { points: [a, b, c], color },
      { points: [a, c, d], color },
    ];
  });
  return [...walls, { points: [topA, topD, topC], color }, { points: [topA, topC, topB], color }];
}

const SKIN: Color = [240, 192, 152];
const DARK: Color = [56, 56, 80];
const STEEL: Color = [200, 208, 224];

interface Look {
  hair: Color;
  outfit: Color;
  trim: Color;
}

/** The body shared by all three heroes: big head, tiny legs. */
function hero({ hair, outfit, trim }: Look): Face[] {
  return [
    ...box({ at: [0.02, 0, -0.12], size: [0.2, 0.3, 0.17], color: DARK }),
    ...box({ at: [0.02, 0, 0.12], size: [0.2, 0.3, 0.17], color: DARK }),
    ...box({ at: [0, 0.28, 0], size: [0.32, 0.44, 0.44], color: outfit, taper: 0.8 }),
    ...box({ at: [0, 0.4, 0], size: [0.36, 0.08, 0.46], color: trim }),
    ...box({ at: [0.02, 0.4, 0.29], size: [0.17, 0.3, 0.15], color: outfit }),
    ...box({ at: [0.03, 0.72, 0], size: [0.38, 0.27, 0.38], color: SKIN }),
    // Two dark eyes, just in front of the face.
    ...box({ at: [0.225, 0.81, -0.09], size: [0.02, 0.11, 0.07], color: DARK }),
    ...box({ at: [0.225, 0.81, 0.09], size: [0.02, 0.11, 0.07], color: DARK }),
    ...box({ at: [-0.02, 0.98, 0], size: [0.5, 0.24, 0.5], color: hair, taper: 0.7 }),
  ];
}

const BLADE: Face[] = [
  ...hero({ hair: [232, 104, 48], outfit: [48, 88, 184], trim: [240, 200, 72] }),
  ...box({ at: [0.2, 0.42, -0.3], size: [0.34, 0.15, 0.15], color: [48, 88, 184] }),
  // An oversized sword, held upright.
  ...box({ at: [0.38, 0.36, -0.3], size: [0.1, 0.24, 0.1], color: DARK }),
  ...box({ at: [0.38, 0.58, -0.3], size: [0.36, 0.07, 0.14], color: [240, 200, 72] }),
  ...box({
    at: [0.38, 0.64, -0.3],
    size: [0.26, 0.85, 0.08],
    color: STEEL,
    taper: 0.7,
    lean: 0.12,
  }),
];

const CANNON: Face[] = [
  ...hero({ hair: [64, 160, 96], outfit: [200, 64, 72], trim: [240, 240, 232] }),
  // One arm is a cannon.
  ...box({ at: [0.24, 0.42, -0.3], size: [0.46, 0.24, 0.24], color: STEEL }),
  ...box({ at: [0.5, 0.39, -0.3], size: [0.14, 0.3, 0.3], color: [240, 184, 40] }),
];

const MEDIC: Face[] = [
  ...hero({ hair: [168, 96, 200], outfit: [240, 240, 248], trim: [64, 184, 176] }),
  ...box({ at: [0.16, 0.42, -0.3], size: [0.28, 0.14, 0.14], color: [240, 240, 248] }),
  // A staff with a crystal on top.
  ...box({ at: [0.3, 0, -0.3], size: [0.07, 1.15, 0.07], color: [144, 104, 72] }),
  ...box({ at: [0.3, 1.15, -0.3], size: [0.2, 0.26, 0.2], color: [96, 232, 208], taper: 0 }),
];

const ARMOR: Color = [232, 168, 40];
const PLATE: Color = [80, 104, 152];
const JOINT: Color = [72, 72, 96];
const EYE: Color = [255, 40, 40];

/** Heavy arms, stubby legs and one red eye. */
const ROBOT: Face[] = [-1, 1].flatMap((side) => [
  ...box({ at: [0.12, 0, side * 0.52], size: [1, 0.26, 0.6], color: PLATE, taper: 0.8 }),
  ...box({ at: [0, 0.24, side * 0.48], size: [0.46, 0.5, 0.42], color: JOINT }),
  // Shoulder, upper arm, then a forearm that is bigger than both.
  ...box({ at: [0, 1.7, side * 1.02], size: [0.86, 0.6, 0.72], color: ARMOR, taper: 0.7 }),
  ...box({ at: [0.1, 1.2, side * 1.08], size: [0.34, 0.56, 0.34], color: JOINT }),
  ...box({ at: [0.42, 0.66, side * 1.1], size: [1.1, 0.64, 0.66], color: PLATE }),
  ...box({ at: [1.02, 0.6, side * 1.1], size: [0.22, 0.76, 0.76], color: ARMOR }),
]);

const ROBOT_BODY: Face[] = [
  ...box({ at: [0, 0.68, 0], size: [0.8, 0.36, 1], color: JOINT }),
  ...box({ at: [0, 0.98, 0], size: [0.95, 0.5, 1.15], color: PLATE, taper: 1.2 }),
  ...box({ at: [0, 1.46, 0], size: [1.2, 0.74, 1.42], color: ARMOR, taper: 0.75 }),
  // Head: a turret with a dark visor and the eye.
  ...box({ at: [0.18, 2.18, 0], size: [0.76, 0.5, 0.8], color: PLATE, taper: 0.8 }),
  ...box({ at: [0.52, 2.24, 0], size: [0.18, 0.28, 0.6], color: DARK }),
  ...box({ at: [0.63, 2.28, 0], size: [0.1, 0.2, 0.24], color: EYE }),
  ...box({ at: [-0.05, 2.62, 0.28], size: [0.12, 0.5, 0.12], color: JOINT, taper: 0, lean: -0.15 }),
  ...box({
    at: [-0.05, 2.62, -0.28],
    size: [0.12, 0.5, 0.12],
    color: JOINT,
    taper: 0,
    lean: -0.15,
  }),
];

export const MODELS = {
  blade: BLADE,
  cannon: CANNON,
  medic: MEDIC,
  robot: [...ROBOT, ...ROBOT_BODY],
} as const;
