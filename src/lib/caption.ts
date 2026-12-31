// Floating text that explains the simulation while it plays.
import { drawLabel } from './font';
import type { Color, Frame } from './polygons';
import type { Simulation } from './simulation';

interface Caption {
  /** The first and last rounds it is shown for. Round 0 is the single full-screen battle. */
  rounds: readonly [first: number, last: number];
  /** Center of the text, from 0 at the left of the frame to 1 at the right. */
  center: number;
  lines: readonly string[];
}

export const CAPTIONS: readonly Caption[] = [
  {
    rounds: [0, 0],
    // Above the party, clear of the robot's health bar.
    center: 0.3,
    lines: ['The battle is driven', 'by random actions.'],
  },
  {
    // The first screens where some battles are won and others lost.
    rounds: [1, 2],
    center: 0.5,
    lines: ['Sometimes luck is in your favor,', 'sometimes it is not.'],
  },
  {
    rounds: [3, 5],
    center: 0.5,
    lines: ['Monte Carlo simulation', 'allows us to quantify', 'the distribution of winning.'],
  },
];

const COLOR: Color = [255, 240, 160];
const SCALE = 2;
const LINE_HEIGHT = 12;
const LETTERS_PER_TICK = 1.5;

/** On phones, this leaves just enough room for two lines above the party's health bar. */
const topOf = (frame: Frame) => frame.height * 0.1 - 14;

/** Count down to the first battle, with a big number between the two sides. */
export function drawCountdown(frame: Frame, seconds: number): void {
  if (seconds <= 0) return;
  const text = 'THE BATTLE BEGINS IN';
  drawLabel(frame, { text, x: frame.width * 0.3, y: topOf(frame), color: COLOR, scale: SCALE });
  const middle = { x: frame.width * 0.49, y: frame.height / 2 - 20 };
  drawLabel(frame, { text: String(seconds), ...middle, color: COLOR, scale: 7 });
}

/** Draw the caption for this moment, if there is one. It is typed out one letter at a time. */
export function drawCaption(frame: Frame, { round, elapsed, ticks }: Simulation): void {
  const caption = CAPTIONS.find(({ rounds: [first, last] }) => round >= first && round <= last);
  if (!caption) return;

  const top = topOf(frame) + Math.sin(ticks * 0.12);
  let letters = round === caption.rounds[0] ? Math.floor(elapsed * LETTERS_PER_TICK) : Infinity;
  caption.lines.forEach((line, index) => {
    // Padding keeps the letters in place while the rest of the line appears.
    const text = line.slice(0, Math.max(0, letters)).padEnd(line.length).toUpperCase();
    const y = top + index * LINE_HEIGHT;
    drawLabel(frame, { text, x: frame.width * caption.center, y, color: COLOR, scale: SCALE });
    letters -= line.length;
  });
}
