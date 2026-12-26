import { expect, test } from 'vitest';
import { otherTheme, resolveTheme } from '../src/lib/theme';

test.each([
  ['night', false, 'night'],
  ['day', true, 'day'],
  [null, true, 'night'],
  [undefined, false, 'day'],
  ['nonsense', true, 'night'],
])('saved %o with a dark device %o gives %o', (saved, deviceIsDark, expected) => {
  expect(resolveTheme(saved, deviceIsDark)).toBe(expected);
});

test('switches between day and night', () => {
  expect(otherTheme('day')).toBe('night');
  expect(otherTheme('night')).toBe('day');
});
