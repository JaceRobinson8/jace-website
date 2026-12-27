import { expect, test } from 'vitest';
import { scatter } from '../src/lib/scatter';

test('scatter repeats for the same cell, varies between cells, and stays from 0 to 1', () => {
  const draw = () => Array.from({ length: 100 }, (_, i) => scatter(i % 10, Math.floor(i / 10)));
  const values = draw();
  expect(draw()).toEqual(values);
  expect(new Set(values).size).toBe(100);
  expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
});
