# jace-website

[![CI](https://github.com/JaceRobinson8/jace-website/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JaceRobinson8/jace-website/actions/workflows/ci.yml?query=branch%3Amain)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fjacerobinson8.github.io%2Fjace-website%2Fcoverage.json)](https://github.com/JaceRobinson8/jace-website/tree/main/tests)

Personal website with a resume and a blog, built with [Astro](https://docs.astro.build) and hosted on GitHub Pages at <https://jacerobinson8.github.io/jace-website/>.

## Quick start

You need Node 22.23.4 or later.

```sh
npm install        # install dependencies and the commit hook
npm run dev        # start the site at http://localhost:4321/jace-website/
npm run check      # run every quality check, as CI does
```

## Add a blog post

1. Create a Markdown file in `src/content/blog/`. The filename becomes the URL: `my-post.md` is served at `/blog/my-post/`.
2. Start the file with this frontmatter:

   ```markdown
   ---
   title: 'My post'
   description: 'One sentence shown in the post list and search results.'
   pubDate: 2026-12-26
   tags: ['python']
   draft: true
   ---

   Write the post here.
   ```

3. Run `npm run dev` to preview it. Drafts appear here, labeled "Draft", but never on the live site.
4. When it is ready, delete the `draft` line, then commit and push to `main`.

`title`, `description` and `pubDate` are required. `updatedDate`, `tags` and `draft` are optional. The rules are in `src/content.config.ts`, and a post that breaks them fails the build. A future `pubDate` does not delay publishing; use `draft` for that.

Delete `src/content/blog/hello-world.md` once you have a real post.

## Update the resume

Edit `src/data/resume.ts`. The home and resume pages both read from it, and your editor and `npm run typecheck` will flag missing or misspelled fields. To get a PDF, open the resume page and print it to PDF.

This repo is public, so keep the original CV and private contact details out of it.

## Change the look

The style is modeled on PlayStation 1 games. It has one bright theme, whatever the visitor's device is set to.

- **Colors and window frames:** the variables at the top of `src/styles/global.css`.
- **Battle scene colors:** `COLORS` in `src/lib/view.ts`. The blue and red team colors are also in `src/components/ResultsChart.astro`, as `--party` and `--robot`, so change both together.
- **Panels:** add `class="window"` to any element to give it the beveled frame.
- **Speech bubbles:** wrap text in `src/components/Dialogue.astro`, which puts a character's portrait beside it. The narrator is a 3D model in `src/lib/narrator.ts`, shown by `src/components/Narrator.astro`.
- **Buttons:** add `class="button"` to a button or link to give it the accent color and cut corners.

The home page battle is spread over these files. To rebalance the fight, edit the `TURNS` table or `FULL_HEALTH` in `battle.ts`. To change the pace, edit `ROUNDS` in `simulation.ts`.

| File                                | What it does                                             |
| ----------------------------------- | -------------------------------------------------------- |
| `src/lib/battle.ts`                 | The rules, and the exact chance of each result           |
| `src/lib/simulation.ts`             | Plays the battles in rounds, and sets the pace           |
| `src/lib/arena.ts`                  | Splits the screen into one tile per battle               |
| `src/lib/caption.ts`                | The text that floats above the battles                   |
| `src/lib/scene.ts`                  | Animates and draws the fighters                          |
| `src/lib/scenery.ts`                | Draws the landscape                                      |
| `src/lib/view.ts`                   | The camera, light and scene colors                       |
| `src/lib/models.ts`                 | The low-poly characters and trees                        |
| `src/lib/polygons.ts`               | Draws the triangles                                      |
| `src/lib/chart.ts`                  | The numbers and labels for the chart and table           |
| `src/lib/chartView.ts`              | Updates the chart and table on the page                  |
| `src/components/Scene.astro`        | Puts it all on the page, with the buttons and statistics |
| `src/components/ResultsChart.astro` | The chart's layout and styles                            |
| `src/components/ResultsTable.astro` | The table under the chart                                |

## Where things are

| Path                | What it holds                               |
| ------------------- | ------------------------------------------- |
| `src/pages/`        | One file per page; the path becomes the URL |
| `src/layouts/`      | The HTML shell around every page            |
| `src/components/`   | Reusable pieces of a page                   |
| `src/content/blog/` | Blog posts                                  |
| `src/data/`         | Resume content                              |
| `src/lib/`          | Plain TypeScript functions                  |
| `src/styles/`       | Site-wide CSS, with the colors at the top   |
| `tests/`            | Tests                                       |

In an `.astro` file, the code between the `---` lines runs at build time, and the HTML template follows it. It is a bit like a Python view function and its Jinja template in one file.

## The tooling, for Python developers

| Job           | Tool here                    | Python equivalent      | Command                        |
| ------------- | ---------------------------- | ---------------------- | ------------------------------ |
| Packages      | npm                          | uv or pip              | `npm install`                  |
| Project file  | `package.json`               | `pyproject.toml`       |                                |
| Lockfile      | `package-lock.json`          | `uv.lock`              | `npm ci` installs exactly this |
| Formatting    | Prettier                     | Black or `ruff format` | `npm run format`               |
| Linting       | ESLint                       | Ruff or flake8         | `npm run lint`                 |
| Type checking | TypeScript via `astro check` | mypy or pyright        | `npm run typecheck`            |
| Testing       | Vitest                       | pytest                 | `npm test`                     |
| Coverage      | Vitest with V8               | pytest-cov             | `npm run test:coverage`        |
| Complexity    | ESLint and SonarJS rules     | Ruff C901 or radon     | part of `npm run lint`         |
| Commit hook   | Husky and lint-staged        | pre-commit             | runs on `git commit`           |

Other useful commands are `npm run lint:fix`, which fixes what ESLint can, and `npm run test:watch`, which reruns tests as you edit.

**When checks run.** Committing lints and formats the staged files. Pushing to `main` or opening a pull request runs everything in GitHub Actions, and `main` is published only if it all passes. Each publish also updates the coverage badge, which shows the share of lines in `src/lib/` that the tests run.

**Types.** As with mypy, types are checked beforehand and ignored at run time. Unlike mypy's default, strict mode is on. `string | undefined` is the counterpart of `str | None`, and `list[0]` includes `undefined` because the list may be empty.

**TypeScript version.** Stay on TypeScript 6 until both `@astrojs/check` and `typescript-eslint` support 7.

### Complexity limits

These are set in `eslint.config.js`, and going over one is an error.

| Rule                           | Limit | What it measures                                            |
| ------------------------------ | ----- | ----------------------------------------------------------- |
| `complexity`                   | 10    | Independent paths through a function, the same idea as C901 |
| `sonarjs/cognitive-complexity` | 15    | How hard a function is to follow; nesting costs extra       |
| `max-depth`                    | 3     | Levels of nested blocks                                     |
| `max-params`                   | 4     | Parameters per function                                     |
| `max-lines-per-function`       | 60    | Lines, ignoring blanks and comments; off in tests           |

To fix a failure, return early instead of nesting, move a branch into its own named function, or replace a long `if` chain with a lookup object. For too many parameters, pass one object.

If breaking a rule really is clearer, turn it off for one line and say why. This is ESLint's `# noqa`:

```ts
// eslint-disable-next-line complexity -- one case per file type reads best together
```

## Deployment

Before the first deploy, open the repo's **Settings → Pages** and set **Source** to **GitHub Actions**. After that, every push to `main` that passes the checks is published.

To use a custom domain, set it on that same page, then set `site` to it and remove `base` in `astro.config.mjs`.
