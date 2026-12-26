// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages serves this repo at https://jacerobinson8.github.io/jace-website/.
  // With a custom domain, set `site` to it and delete `base`.
  site: 'https://jacerobinson8.github.io',
  base: '/jace-website',
  integrations: [sitemap()],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      // Leave choosing between them to global.css.
      defaultColor: false,
    },
  },
});
