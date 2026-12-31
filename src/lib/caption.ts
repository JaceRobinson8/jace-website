// Floating text that explains the simulation while it plays.
import { drawLabel, drawRect } from './font';
import type { Color, Frame } from './polygons';
import { isFinished, LAST_ROUND, type Simulation } from './simulation';

interface Message {
  lines: readonly string[];
  /** Words to highlight. They must all be on one line. */
  emphasis: string;
}

interface Caption extends Message {
  /** The first and last rounds it is shown for. Round 0 is the single full-screen battle. */
  rounds: readonly [first: number, last: number];
  /** Center of the text, from 0 at the left of the frame to 1 at the right. */
  center: number;
  inPanel?: boolean;
}

export const CAPTIONS: readonly Caption[] = [
  {
    rounds: [0, 0],
    // Above the party, clear of the robot's health bar.
    center: 0.3,
    lines: ['Every attack is', 'a roll of the dice,'],
    emphasis: 'roll of the dice',
  },
  {
    // The first screens where some battles are won and others lost.
    rounds: [1, 2],
    center: 0.5,
    lines: ['so no two battles', 'are the same.'],
    emphasis: 'no two battles',
  },
  {
    rounds: [3, 5],
    center: 0.5,
    lines: ['Simulating thousands of battles', 'reveals the odds.'],
    emphasis: 'thousands of battles',
  },
  {
    rounds: [6, LAST_ROUND],
    center: 0.5,
    lines: ['More battles,', 'smaller margin of error.'],
    emphasis: 'smaller margin of error',
    inPanel: true,
  },
];

/** Shown over the results at the end, to return to the question in the introduction. */
export const FINALE: Message = {
  lines: ['Now you know the odds.', 'Fight or turn back?'],
  emphasis: 'Fight or turn back?',
};

const COLOR: Color = [255, 255, 255];
const HIGHLIGHT: Color = [255, 208, 48];
const SCALE = 2;
const FINALE_SCALE = 3;
const PANEL: Color = [16, 16, 40];
const LETTERS_PER_TICK = 1.5;

/** On phones, this leaves just enough room for two lines above the party's health bar. */
const topOf = (frame: Frame) => frame.height * 0.1 - 14;

/** Count down to the first battle, with a big number between the two sides. */
export function drawCountdown(frame: Frame, seconds: number): void {
  if (seconds <= 0) return;
  const text = 'THE BATTLE BEGINS IN';
  drawLabel(frame, { text, x: frame.width * 0.3, y: topOf(frame), color: COLOR, scale: SCALE });
  const middle = { x: frame.width * 0.49, y: frame.height / 2 - 20 };
  drawLabel(frame, { text: String(seconds), ...middle, color: HIGHLIGHT, scale: 7 });
}

/** Split a line into its plain and highlighted letters, with spaces in place of the others. */
function splitEmphasis(line: string, emphasis: string): [string, string] {
  if (!line.includes(emphasis)) return [line, ''];
  const [before = '', after = ''] = line.split(emphasis);
  return [
    before + ' '.repeat(emphasis.length) + after,
    ' '.repeat(before.length) + emphasis + ' '.repeat(after.length),
  ];
}

interface Placement {
  /** Center of the text. */
  x: number;
  top: number;
  scale: number;
  /** How many letters have been typed so far. */
  letters: number;
}

function drawMessage(frame: Frame, message: Message, { x, top, scale, letters }: Placement): void {
  let remaining = letters;
  message.lines.forEach((line, index) => {
    const shown = Math.max(0, remaining);
    const y = top + index * scale * 6;
    splitEmphasis(line, message.emphasis).forEach((part, layer) => {
      // Padding keeps the letters in place while the rest of the line appears.
      const text = part.slice(0, shown).padEnd(line.length).toUpperCase();
      drawLabel(frame, { text, x, y, color: layer ? HIGHLIGHT : COLOR, scale });
    });
    remaining -= line.length;
  });
}

/** Text in a dark panel in the middle of the screen, for when the results behind it are busy. */
function drawPanel(frame: Frame, message: Message, scale: number, letters: number): void {
  const longest = Math.max(...message.lines.map((line) => line.length));
  const width = (longest * 4 + 7) * scale;
  const height = (message.lines.length * 6 + 5) * scale;
  const x = Math.round((frame.width - width) / 2);
  const y = Math.round((frame.height - height) / 2);
  drawRect(frame, { x: x - 2, y: y - 2, width: width + 4, height: height + 4 }, COLOR);
  drawRect(frame, { x, y, width, height }, PANEL);
  drawMessage(frame, message, { x: frame.width / 2, top: y + 3 * scale, scale, letters });
}

/** Draw the caption for this moment, if there is one. It is typed out one letter at a time. */
export function drawCaption(frame: Frame, simulation: Simulation): void {
  if (isFinished(simulation)) {
    drawPanel(frame, FINALE, FINALE_SCALE, Infinity);
    return;
  }
  const { round, elapsed, ticks } = simulation;
  const caption = CAPTIONS.find(({ rounds: [first, last] }) => round >= first && round <= last);
  if (!caption) return;

  const letters = round === caption.rounds[0] ? Math.floor(elapsed * LETTERS_PER_TICK) : Infinity;
  if (caption.inPanel) {
    drawPanel(frame, caption, SCALE, letters);
    return;
  }
  drawMessage(frame, caption, {
    x: frame.width * caption.center,
    top: topOf(frame) + Math.sin(ticks * 0.12),
    scale: SCALE,
    letters,
  });
}
