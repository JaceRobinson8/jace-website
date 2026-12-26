import { expect, test } from 'vitest';
import { formatDate } from '../src/lib/dates';

test('formats a date for readers', () => {
  expect(formatDate(new Date('2026-12-26'))).toBe('December 26, 2026');
});

test('keeps the UTC day at both ends of the day', () => {
  expect(formatDate(new Date('2026-01-01T00:00:00Z'))).toBe('January 1, 2026');
  expect(formatDate(new Date('2026-01-01T23:59:59Z'))).toBe('January 1, 2026');
});
