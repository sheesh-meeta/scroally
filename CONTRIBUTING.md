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
  element.ts          the <scro-ally> element: layout, input, rendering
  core.ts             public API without allies
  index.ts            core plus every built-in ally
  react.ts            React wrapper
  engine/             logic with no DOM: speed, decisions, merging, SVG checks
  styles/rig.css      bar layout, part names, shared keyframes
  categories/<id>/    category.json (behavior) + category.css (animations)
  allies/<id>/        ally.json + ally.svg + ally.css (colors)
test/                 unit tests (Vitest)
e2e/                  browser tests (Playwright)
demo/                 demo page and ally studio
docs/                 guides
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

1. Update `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Tag the commit `vX.Y.Z` and push the tag.
3. Run `npm publish`.
