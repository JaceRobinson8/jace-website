import { expect, test } from 'vitest';
import { makeFacets } from '../src/lib/facets';

test('makes two triangles for each cell', () => {
  expect(makeFacets(3, 2, 100)).toHaveLength(12);
});

test('gives the same result every time', () => {
  expect(makeFacets(3, 2, 100)).toEqual(makeFacets(3, 2, 100));
});
