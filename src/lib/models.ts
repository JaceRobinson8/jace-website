// The low-poly models. Everyone faces right (+x) and stands on the origin.
import { mix, type Color, type Face, type Vec3 } from './polygons';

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

interface Tube {
  from: Point;
  to: Point;
  /** Radius at each end; 0 makes a spike. */
  radius: readonly [from: number, to: number];
  color: Color;
  sides?: number;
}

type Point = readonly [x: number, y: number, z: number];

/** A many-sided rod between any two points. Limbs, hair and tree branches are made of these. */
export function tube({ from, to, radius, color, sides = 6 }: Tube): Face[] {
  const axis = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  // Two directions at right angles to the rod, and to each other.
  const across = unit(cross(Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], axis));
  const along = cross(across, axis);

  const rim = (index: number, end: Point, size: number): Vec3 => {
    const angle = ((index + 0.5) / sides) * Math.PI * 2;
    const [u, v] = [Math.cos(angle) * size, Math.sin(angle) * size];
    return {
      x: end[0] + across[0] * u + along[0] * v,
      y: end[1] + across[1] * u + along[1] * v,
      z: end[2] + across[2] * u + along[2] * v,
    };
  };
  const [start, end] = [
    { x: from[0], y: from[1], z: from[2] },
    { x: to[0], y: to[1], z: to[2] },
  ];
  return Array.from({ length: sides }, (_, i): Face[] => {
    const [a, b] = [rim(i, from, radius[0]), rim(i, to, radius[1])];
    const [c, d] = [rim(i + 1, to, radius[1]), rim(i + 1, from, radius[0])];
    return [
      { points: [a, b, c], color },
      { points: [a, c, d], color },
      { points: [end, c, b], color },
      { points: [start, a, d], color },
    ];
  }).flat();
}

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit([x, y, z]: Point): Point {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

const SKIN: Color = [255, 208, 168];
const DARK: Color = [48, 44, 64];
const STEEL: Color = [208, 216, 232];
const WHITE: Color = [255, 255, 255];
const GOLD: Color = [248, 192, 48];
const LEATHER: Color = [136, 84, 52];

const LEFT_AND_RIGHT = [1, -1] as const;

interface Outfit {
  top: Color;
  sleeves: Color;
  legs: Color;
  boots: Color;
  gloves: Color;
  belt: Color;
  eyes: Color;
}

/** Darken the leg farther from the camera, so that the two don't blend into one. */
function tint(color: Color, side: 1 | -1): Color {
  return side === 1 ? mix(color, DARK, 0.35) : color;
}

/** Slim limbs with oversized boots and gloves. */
function buildLimbs({ sleeves, legs, boots, gloves }: Outfit): Face[] {
  return LEFT_AND_RIGHT.flatMap((side) => [
    // Leg: thigh, chunky boot, foot.
    ...tube({
      from: [0, 0.9, side * 0.09],
      to: [0.02, 0.5, side * 0.13],
      radius: [0.08, 0.07],
      color: tint(legs, side),
    }),
    ...tube({
      from: [0.01, 0.1, side * 0.14],
      to: [0.02, 0.52, side * 0.13],
      radius: [0.1, 0.135],
      color: tint(boots, side),
    }),
    ...box({
      at: [0.07, 0, side * 0.15],
      size: [0.38, 0.15, 0.21],
      color: tint(boots, side),
      taper: 0.8,
    }),
    // Arm: sleeve, forearm, chunky glove.
    ...tube({
      from: [0, 1.4, side * 0.2],
      to: [0.02, 1.14, side * 0.31],
      radius: [0.085, 0.06],
      color: sleeves,
    }),
    ...tube({
      from: [0.02, 1.15, side * 0.31],
      to: [0.13, 0.98, side * 0.31],
      radius: [0.05, 0.05],
      color: SKIN,
    }),
    ...tube({
      from: [0.1, 1.03, side * 0.31],
      to: [0.25, 0.84, side * 0.3],
      radius: [0.08, 0.12],
      color: gloves,
    }),
  ]);
}

function buildHead(eyes: Color): Face[] {
  return [
    ...tube({ from: [0, 1.42, 0], to: [0.01, 1.56, 0], radius: [0.05, 0.05], color: SKIN }),
    ...tube({
      from: [0.03, 1.53, 0],
      to: [0.02, 1.68, 0],
      radius: [0.11, 0.21],
      color: SKIN,
      sides: 8,
    }),
    ...tube({
      from: [0.02, 1.68, 0],
      to: [0, 1.95, 0],
      radius: [0.21, 0.19],
      color: SKIN,
      sides: 8,
    }),
    ...LEFT_AND_RIGHT.flatMap((side) => [
      // Tall eyes: white with a colored inner half, under a dark lash.
      ...box({ at: [0.215, 1.67, side * 0.1], size: [0.03, 0.14, 0.1], color: WHITE }),
      ...box({ at: [0.235, 1.66, side * 0.085], size: [0.03, 0.14, 0.06], color: eyes }),
      ...box({ at: [0.225, 1.81, side * 0.1], size: [0.03, 0.015, 0.1], color: DARK }),
    ]),
  ];
}

function buildHero(outfit: Outfit): Face[] {
  const { top, belt, legs, eyes } = outfit;
  return [
    ...buildLimbs(outfit),
    ...buildHead(eyes),
    ...tube({ from: [0, 0.84, 0], to: [0, 0.98, 0], radius: [0.15, 0.13], color: legs }),
    ...tube({ from: [0, 0.96, 0], to: [0, 1.03, 0], radius: [0.145, 0.14], color: belt }),
    // A narrow waist widening to the shoulders.
    ...tube({ from: [0, 1.02, 0], to: [0, 1.36, 0], radius: [0.12, 0.2], color: top }),
    ...tube({ from: [0, 1.36, 0], to: [0, 1.46, 0], radius: [0.2, 0.09], color: top }),
  ];
}

/** Hair is a cap with spikes, each given as a base and a tip. */
function buildHair(color: Color, spikes: readonly (readonly [Point, Point])[]): Face[] {
  return [
    ...tube({ from: [-0.05, 1.8, 0], to: [-0.04, 2.02, 0], radius: [0.25, 0.17], color, sides: 8 }),
    ...tube({ from: [-0.1, 1.6, 0], to: [-0.08, 1.84, 0], radius: [0.15, 0.22], color, sides: 8 }),
    ...spikes.flatMap(([from, to]) => tube({ from, to, radius: [0.1, 0], color, sides: 4 })),
  ];
}

const BLADE: Face[] = [
  ...buildHero({
    top: [32, 152, 136],
    sleeves: [248, 244, 232],
    legs: [88, 80, 104],
    boots: LEATHER,
    gloves: LEATHER,
    belt: GOLD,
    eyes: [40, 136, 96],
  }),
  ...buildHair(
    [240, 112, 40],
    [
      [
        [0.05, 1.98, 0],
        [0.22, 2.2, 0.04],
      ],
      [
        [-0.04, 2, 0.1],
        [0, 2.28, 0.2],
      ],
      [
        [-0.04, 2, -0.1],
        [0, 2.26, -0.22],
      ],
      [
        [-0.16, 1.94, 0],
        [-0.4, 2.16, 0],
      ],
      [
        [-0.2, 1.8, 0.1],
        [-0.46, 1.86, 0.16],
      ],
      [
        [-0.2, 1.8, -0.1],
        [-0.46, 1.84, -0.18],
      ],
      [
        [0.12, 1.94, 0.08],
        [0.27, 1.8, 0.14],
      ],
      [
        [0.12, 1.94, -0.08],
        [0.27, 1.82, -0.13],
      ],
    ],
  ),
  // A scarf trailing behind.
  ...tube({ from: [0, 1.42, 0], to: [0, 1.52, 0], radius: [0.13, 0.12], color: [224, 56, 64] }),
  ...tube({
    from: [-0.08, 1.46, 0.02],
    to: [-0.6, 1.3, 0.1],
    radius: [0.05, 0.1],
    color: [224, 56, 64],
    sides: 4,
  }),
  // An oversized sword, held out toward the enemy.
  ...tube({
    from: [0.18, 0.8, -0.3],
    to: [0.38, 0.92, -0.31],
    radius: [0.035, 0.035],
    color: DARK,
  }),
  ...tube({
    from: [0.37, 0.91, -0.31],
    to: [0.42, 0.94, -0.31],
    radius: [0.15, 0.15],
    color: GOLD,
    sides: 4,
  }),
  ...tube({
    from: [0.42, 0.94, -0.31],
    to: [1.05, 1.34, -0.34],
    radius: [0.08, 0.11],
    color: STEEL,
    sides: 4,
  }),
  ...tube({
    from: [1.05, 1.34, -0.34],
    to: [1.28, 1.49, -0.35],
    radius: [0.11, 0],
    color: WHITE,
    sides: 4,
  }),
];

const JUMPSUIT: Color = [248, 168, 48];

const CANNON: Face[] = [
  ...buildHero({
    top: JUMPSUIT,
    sleeves: JUMPSUIT,
    legs: JUMPSUIT,
    boots: [72, 80, 104],
    gloves: [72, 80, 104],
    belt: DARK,
    eyes: [168, 72, 40],
  }),
  // A neat bob, with goggles pushed up on top.
  ...buildHair(
    [56, 168, 104],
    [
      [
        [-0.06, 1.72, 0.19],
        [0.06, 1.44, 0.2],
      ],
      [
        [-0.06, 1.72, -0.19],
        [0.06, 1.44, -0.2],
      ],
      [
        [-0.18, 1.7, 0.1],
        [-0.26, 1.42, 0.12],
      ],
      [
        [-0.18, 1.7, -0.1],
        [-0.26, 1.42, -0.12],
      ],
      [
        [0.12, 1.96, 0],
        [0.26, 1.8, 0.02],
      ],
    ],
  ),
  ...LEFT_AND_RIGHT.flatMap((side) =>
    tube({
      from: [0.13, 1.93, side * 0.09],
      to: [0.24, 1.97, side * 0.09],
      radius: [0.08, 0.075],
      color: [120, 216, 248],
    }),
  ),
  // One arm ends in a cannon as long as her leg.
  ...tube({
    from: [0.06, 1.1, -0.32],
    to: [0.62, 1.04, -0.34],
    radius: [0.12, 0.17],
    color: STEEL,
    sides: 8,
  }),
  ...tube({
    from: [0.58, 1.045, -0.34],
    to: [0.74, 1.03, -0.345],
    radius: [0.2, 0.2],
    color: [216, 64, 56],
    sides: 8,
  }),
  ...tube({
    from: [0.73, 1.03, -0.345],
    to: [0.76, 1.03, -0.345],
    radius: [0.13, 0.13],
    color: DARK,
    sides: 8,
  }),
];

const COAT: Color = [248, 248, 255];
const VIOLET: Color = [152, 88, 200];

const MEDIC: Face[] = [
  ...buildHero({
    top: COAT,
    sleeves: COAT,
    legs: [96, 88, 136],
    boots: [64, 176, 176],
    gloves: [64, 176, 176],
    belt: [64, 176, 176],
    eyes: [128, 64, 176],
  }),
  // The coat flares out below the belt.
  ...tube({ from: [-0.02, 0.6, 0], to: [0, 0.98, 0], radius: [0.27, 0.15], color: COAT, sides: 8 }),
  // A long ponytail.
  ...buildHair(VIOLET, [
    [
      [0.12, 1.96, 0.07],
      [0.26, 1.78, 0.13],
    ],
    [
      [0.12, 1.96, -0.07],
      [0.26, 1.78, -0.13],
    ],
  ]),
  ...tube({ from: [-0.2, 1.92, 0], to: [-0.44, 1.7, 0], radius: [0.08, 0.13], color: VIOLET }),
  ...tube({ from: [-0.44, 1.7, 0], to: [-0.5, 1.05, 0], radius: [0.13, 0], color: VIOLET }),
  // A staff with a crystal on top.
  ...tube({
    from: [0.27, 0, -0.32],
    to: [0.27, 1.7, -0.32],
    radius: [0.035, 0.035],
    color: LEATHER,
    sides: 4,
  }),
  ...tube({
    from: [0.27, 1.68, -0.32],
    to: [0.27, 1.84, -0.32],
    radius: [0.03, 0.13],
    color: [96, 240, 208],
    sides: 5,
  }),
  ...tube({
    from: [0.27, 1.84, -0.32],
    to: [0.27, 2.08, -0.32],
    radius: [0.13, 0],
    color: [160, 255, 232],
    sides: 5,
  }),
];

const ARMOR: Color = [248, 184, 48];
const PLATE: Color = [72, 104, 176];
const JOINT: Color = [80, 80, 104];
const EYE: Color = [255, 40, 40];

/** Thin joints between heavy armor, and forearms bigger than its legs. */
const ROBOT_LIMBS: Face[] = LEFT_AND_RIGHT.flatMap((side) => [
  ...box({ at: [0.12, 0, side * 0.5], size: [0.95, 0.24, 0.58], color: PLATE, taper: 0.75 }),
  ...tube({
    from: [0, 0.2, side * 0.48],
    to: [0, 0.66, side * 0.44],
    radius: [0.27, 0.2],
    color: ARMOR,
  }),
  ...tube({
    from: [0, 0.6, side * 0.42],
    to: [0, 1.05, side * 0.3],
    radius: [0.13, 0.15],
    color: JOINT,
  }),
  ...tube({
    from: [0, 2.2, side * 0.96],
    to: [0, 1.76, side * 1.04],
    radius: [0.26, 0.44],
    color: ARMOR,
    sides: 8,
  }),
  ...tube({
    from: [0, 1.8, side * 1.05],
    to: [0.12, 1.2, side * 1.16],
    radius: [0.15, 0.13],
    color: JOINT,
  }),
  ...tube({
    from: [0.02, 1.32, side * 1.16],
    to: [0.78, 0.86, side * 1.12],
    radius: [0.24, 0.42],
    color: PLATE,
    sides: 8,
  }),
  ...tube({
    from: [0.74, 0.88, side * 1.12],
    to: [1, 0.72, side * 1.11],
    radius: [0.46, 0.34],
    color: ARMOR,
    sides: 8,
  }),
]);

const ROBOT_BODY: Face[] = [
  ...tube({ from: [0, 0.92, 0], to: [0, 1.3, 0], radius: [0.36, 0.3], color: JOINT, sides: 8 }),
  ...tube({ from: [0, 1.24, 0], to: [0, 1.72, 0], radius: [0.4, 0.84], color: PLATE, sides: 8 }),
  ...tube({ from: [0, 1.72, 0], to: [0, 2.2, 0], radius: [0.84, 0.5], color: ARMOR, sides: 8 }),
  // A domed head with one big eye in a dark socket.
  ...tube({
    from: [0.1, 2.14, 0],
    to: [0.1, 2.5, 0],
    radius: [0.42, 0.42],
    color: PLATE,
    sides: 8,
  }),
  ...tube({
    from: [0.1, 2.5, 0],
    to: [0.1, 2.76, 0],
    radius: [0.42, 0.16],
    color: ARMOR,
    sides: 8,
  }),
  ...tube({
    from: [0.4, 2.36, 0],
    to: [0.56, 2.36, 0],
    radius: [0.23, 0.21],
    color: DARK,
    sides: 8,
  }),
  ...tube({
    from: [0.54, 2.36, 0],
    to: [0.63, 2.36, 0],
    radius: [0.15, 0.12],
    color: EYE,
    sides: 8,
  }),
  ...LEFT_AND_RIGHT.flatMap((side) =>
    tube({
      from: [0.05, 2.56, side * 0.3],
      to: [-0.2, 3.02, side * 0.52],
      radius: [0.09, 0],
      color: JOINT,
      sides: 4,
    }),
  ),
];

export const MODELS = {
  blade: BLADE,
  cannon: CANNON,
  medic: MEDIC,
  robot: [...ROBOT_LIMBS, ...ROBOT_BODY],
} as const;

const LEAVES: readonly Color[] = [
  [40, 128, 64],
  [56, 152, 72],
  [80, 176, 80],
];

/** A trunk under three shaggy layers of leaves, each smaller and brighter. */
export function buildTree(x: number, z: number, size: number): Face[] {
  const layers = LEAVES.flatMap((color, i) =>
    tube({
      from: [x, (0.55 + i * 0.62) * size, z],
      to: [x, (1.4 + i * 0.62) * size, z],
      radius: [(0.85 - i * 0.19) * size, (0.36 - i * 0.16) * size],
      color,
      sides: 7,
    }),
  );
  const trunk = tube({
    from: [x, 0, z],
    to: [x, 0.7 * size, z],
    radius: [0.17 * size, 0.13 * size],
    color: LEATHER,
    sides: 5,
  });
  return [...trunk, ...layers];
}
