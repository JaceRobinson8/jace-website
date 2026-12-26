import { expect, test } from 'vitest';
import { withBase } from '../src/lib/paths';

// `test.each` is Vitest's version of `pytest.mark.parametrize`.
test.each([
  ['/blog/', '/jace-website', '/jace-website/blog/'],
  ['/blog/', '/jace-website/', '/jace-website/blog/'],
  ['blog/', '/jace-website', '/jace-website/blog/'],
  ['/', '/jace-website', '/jace-website/'],
  ['/blog/', '/', '/blog/'],
])('withBase(%o, %o) is %o', (path, base, expected) => {
  expect(withBase(path, base)).toBe(expected);
});
