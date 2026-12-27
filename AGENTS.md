## Development

When starting the dev server, use background mode:

```
npx astro dev --background
```

Manage the background server with `npx astro dev stop`, `npx astro dev status`, and `npx astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Quality checks

Run `npm run check` before calling work done. It runs formatting, linting (including complexity limits), type checking, tests and the build. See `README.md` for what each tool does.

- Fix the code rather than raising a limit or disabling a rule. If a rule must be disabled, do it for one line and give the reason.
- Keep TypeScript on version 6 until `@astrojs/check` and `typescript-eslint` support 7.

## Conventions

- The owner mainly writes Python. Explain TypeScript-specific tools and idioms when they come up.
- Resume content belongs in `src/data/resume.ts`, never in pages. Do not invent or embellish it.
- The repo is public. Do not commit the original CV, a phone number or a street address.
- Wrap every internal link in `withBase()` from `src/lib/paths.ts`, because the site is served under `/jace-website`.
- Put logic in `src/lib/` with tests in `tests/`, and keep `.astro` files mostly markup.
- Put helpers that only tests use in `tests/helpers.ts`, not `src/lib/`. Export a name only if another file or a test imports it.
- Reuse the `.window` and `.button` classes and the color variables in `src/styles/global.css` before writing new styles.
