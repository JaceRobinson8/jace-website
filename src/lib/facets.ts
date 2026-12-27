import { scatter } from './scatter';

interface Facet {
  /** Corners in the format an SVG `<polygon>` expects. */
  points: string;
  /** Brightness step, from 0 to 3. */
  tone: number;
}

/** Cover a rectangle of `columns` × `rows` cells with uneven triangles. */
export function makeFacets(columns: number, rows: number, size: number): Facet[] {
  const corner = (i: number, j: number): string => {
    const x = (i + (scatter(i, j) - 0.5) * 0.7) * size;
    const y = (j + (scatter(j + 50, i) - 0.5) * 0.7) * size;
    return `${Math.round(x)},${Math.round(y)}`;
  };
  return Array.from({ length: columns * rows }, (_, index): Facet[] => {
    const i = index % columns;
    const j = Math.floor(index / columns);
    const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    return [
      { points: `${a} ${b} ${c}`, tone: Math.floor(scatter(i, j + 9) * 4) },
      { points: `${a} ${c} ${d}`, tone: Math.floor(scatter(i + 9, j) * 4) },
    ];
  }).flat();
}
