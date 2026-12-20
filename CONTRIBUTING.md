# Contributing

Thanks for helping. Bug reports, new allies and new categories are all welcome.

## Set up

```bash
npm install
npm run dev     # demo page at http://localhost:5173
```

## Before you open a pull request

```bash
npm run check      # types, unit tests and build
npm run test:e2e   # browser tests (run `npx playwright install chromium` once first)
```

CI runs the same commands.

## Project layout

```
src/
  element.ts          the <scro-ally> element: options, layout, input, the motion loop
  core.ts             public API without allies
  index.ts            core plus every built-in ally
  react.ts            React wrapper
  lottie.ts, rive.ts  add-ons for Lottie and Rive art
  engine/             logic with no DOM: speed, decisions, merging, SVG checks
  dom/                scroller (page or box, x or y), rider (one ally on screen), renderers
  styles/rig.css      bar layout, part names, shared keyframes
  categories/<id>/    category.json (behavior) + category.css (animations)
  allies/<id>/        ally.json + ally.svg + ally.css (colors)
test/                 unit tests (Vitest)
e2e/                  browser tests (Playwright)
demo/                 demo page, ally studio, Lottie example
docs/                 guides and gallery
```

## Adding an ally

1. Make a folder `src/allies/<id>/` with `ally.json`, `ally.svg` and `ally.css`. Copy an ally from the same category to start.
2. Add an `index.ts` like the other allies, and import it in `src/index.ts`.
3. Run `npm run check`. The built-in tests check that the art has every part its category needs.
4. Add a row to the allies table in `README.md`.

Allies must be original work. Don't submit characters from films, games, cartoons or brands.

## Adding a category

1. Make a folder `src/categories/<id>/` with `category.json` and `category.css`.
2. Every animation in `library` needs a CSS rule; the tests check this.
3. Add at least one ally that uses it, and a row to the table in `docs/create-an-ally.md`.
4. Base behavior on what the real thing does. Objects don't sleep, fish don't close their eyes, rockets land.

## Style

- TypeScript, strict. Keep `engine/` free of DOM access so it stays unit-testable.
- Comments explain why, not what.
- User-facing messages say what is wrong and how to fix it, in plain words.

## Releasing

One-time setup: create an npm access token (npmjs.com → Access Tokens → Generate, type "Automation") and add it to the repository as the secret `NPM_TOKEN` (Settings → Secrets and variables → Actions).

For each release:

1. Update `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Commit and push to `main`.
3. In the Actions tab, open **Release** and click **Run workflow** (or push a tag `vX.Y.Z` with the same version).
4. The workflow checks everything, publishes to npm and creates the GitHub release and its tag.
