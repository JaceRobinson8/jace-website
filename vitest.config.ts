/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Using Astro's own Vite config lets tests import .astro files and `astro:` modules.
export default getViteConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/lib/**/*.ts'],
      // CI reads `json-summary` to make the coverage badge.
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
