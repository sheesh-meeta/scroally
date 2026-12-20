# Changelog

All notable changes are listed here. This project follows [Semantic Versioning](https://semver.org).

## Unreleased

- Swapping allies mid-scroll (e.g. entering a `data-scroally-ally` section) no longer resets the speed, so a fast scroll stays fast.
- The spider's legs have their own color setting, `--spider-legs`, so they stay visible on dark sites.
- New demo site: a live hero window, a configurator that writes the code, all nine allies side by side, and a drag-and-drop ally studio.

## 1.0.0

First release.

- `<scro-ally>` web component that replaces the page scrollbar with an animated ally.
- Reacts to direction and speed, rests in steps, wakes up, turns between views, and knows when it is near the top or bottom of the page.
- Nine categories with one ally each: thruster (rocket), winged (bird), walker (cat), climber (spider), aircraft (plane), swimmer (fish), roller (ball), floater (balloon), canopy (parachute).
- Allies travel the full length of the track, from its start at the top of the page to its end at the bottom.
- A tether from the top of the track to the ally, used for the spider's thread.
- Allies inherit behavior from a category and change only what differs. `customizeCategory()` changes a category for one site.
- Art from design tools works as exported: layer names become part names. Pasted SVG is cleaned of anything that could run code.
- `checkAlly()` explains missing parts in plain words. `preview()` holds any animation on screen.
- Expand-on-hover and overlay layouts, optional track, drag and click to scroll, zoom scaling, reduced motion, right-to-left pages, touch support, print and high-contrast fallback.
- Scroll boxes (`for="#selector"`) and horizontal scrollbars (`axis="x"`).
- A companion ally that follows the first (`companion`).
- Sections that swap in their own ally (`data-scroally-ally`).
- Night mood (`mood`), end-of-page confetti (`celebrate`), a warp on jumps, and stepping aside while pinch-zoomed.
- A visitor on/off switch (`toggle`) that is remembered, plus the `enabled` property.
- Events: `scroally:change`, `scroally:end`, `scroally:toggle`.
- Lottie and Rive art through `scroally/lottie` and `scroally/rive`; `registerRenderer()` for other formats.
- React wrapper (`scroally/react`) and per-ally imports (`scroally/allies/<name>`).
- Community gallery and an npm release workflow.
