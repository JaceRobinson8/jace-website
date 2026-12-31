// Chunky 3×5 pixel lettering for damage numbers, results and captions.
import { setPixel, type Color, type Frame } from './polygons';

const GLYPHS: Record<string, readonly string[]> = {
  '0': ['###', '# #', '# #', '# #', '###'],
  '1': [' # ', '## ', ' # ', ' # ', '###'],
  '2': ['###', '  #', '###', '#  ', '###'],
  '3': ['###', '  #', ' ##', '  #', '###'],
  '4': ['# #', '# #', '###', '  #', '  #'],
  '5': ['###', '#  ', '###', '  #', '###'],
  '6': ['###', '#  ', '###', '# #', '###'],
  '7': ['###', '  #', '  #', ' # ', ' # '],
  '8': ['###', '# #', '###', '# #', '###'],
  '9': ['###', '# #', '###', '  #', '###'],
  A: ['###', '# #', '###', '# #', '# #'],
  B: ['## ', '# #', '## ', '# #', '## '],
  C: ['###', '#  ', '#  ', '#  ', '###'],
  D: ['## ', '# #', '# #', '# #', '## '],
  E: ['###', '#  ', '## ', '#  ', '###'],
  F: ['###', '#  ', '## ', '#  ', '#  '],
  G: ['###', '#  ', '# #', '# #', '###'],
  H: ['# #', '# #', '###', '# #', '# #'],
  I: ['###', ' # ', ' # ', ' # ', '###'],
  J: ['  #', '  #', '  #', '# #', '###'],
  K: ['# #', '# #', '## ', '# #', '# #'],
  L: ['#  ', '#  ', '#  ', '#  ', '###'],
  M: ['# #', '###', '###', '# #', '# #'],
  N: ['## ', '# #', '# #', '# #', '# #'],
  O: ['###', '# #', '# #', '# #', '###'],
  P: ['###', '# #', '###', '#  ', '#  '],
  Q: ['###', '# #', '# #', '###', '  #'],
  R: ['## ', '# #', '## ', '# #', '# #'],
  S: ['###', '#  ', '###', '  #', '###'],
  T: ['###', ' # ', ' # ', ' # ', ' # '],
  U: ['# #', '# #', '# #', '# #', '###'],
  V: ['# #', '# #', '# #', '# #', ' # '],
  W: ['# #', '# #', '###', '###', '# #'],
  X: ['# #', '# #', ' # ', '# #', '# #'],
  Y: ['# #', '# #', ' # ', ' # ', ' # '],
  Z: ['###', '  #', ' # ', '#  ', '###'],
  ',': ['   ', '   ', '   ', ' # ', '#  '],
  '?': ['###', '  #', ' ##', '   ', ' # '],
  '.': ['   ', '   ', '   ', '   ', ' # '],
};

const OUTLINE: Color = [16, 16, 40];

interface Label {
  text: string;
  /** Center of the text. */
  x: number;
  y: number;
  color: Color;
  /** Size of each dot, in pixels. */
  scale: number;
}

export function drawRect(
  frame: Frame,
  { x, y, width, height }: { x: number; y: number; width: number; height: number },
  color: Color,
): void {
  for (let row = Math.max(0, y); row < Math.min(frame.height, y + height); row++) {
    for (let column = Math.max(0, x); column < Math.min(frame.width, x + width); column++) {
      setPixel(frame, column, row, color);
    }
  }
}

export function drawLabel(frame: Frame, { text, x, y, color, scale }: Label): void {
  const left = Math.round(x - (text.length * 4 * scale - scale) / 2);
  const dots = [...text].flatMap((letter, index) =>
    (GLYPHS[letter] ?? []).flatMap((line, row) =>
      [...line].flatMap((mark, column) =>
        mark === '#'
          ? [{ x: left + index * 4 * scale + column * scale, y: Math.round(y) + row * scale }]
          : [],
      ),
    ),
  );
  // Draw all of the outline first, so that it never covers a neighboring letter.
  for (const dot of dots) {
    drawRect(frame, { x: dot.x - 1, y: dot.y - 1, width: scale + 2, height: scale + 2 }, OUTLINE);
  }
  for (const dot of dots) drawRect(frame, { ...dot, width: scale, height: scale }, color);
}
