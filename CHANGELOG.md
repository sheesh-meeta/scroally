# Changelog

All notable changes are listed here. This project follows [Semantic Versioning](https://semver.org).

## 1.0.0

First release.

- `<scro-ally>` web component that replaces the page scrollbar with an animated ally.
- Reacts to direction and speed, rests in steps, wakes up, turns between views, and knows when it is near the top or bottom of the page.
- Eight categories with one ally each: thruster (rocket), winged (bird), walker (cat), climber (spider), aircraft (plane), swimmer (fish), roller (ball), floater (balloon).
- Allies inherit behavior from a category and change only what differs. `customizeCategory()` changes a category for one site.
- Art from design tools works as exported: layer names become part names. Pasted SVG is cleaned of anything that could run code.
- `checkAlly()` explains missing parts in plain words. `preview()` holds any animation on screen.
- Expand-on-hover and overlay layouts, optional track, drag and click to scroll, zoom scaling, reduced motion, right-to-left pages, touch support, print and high-contrast fallback.
- React wrapper (`scroally/react`) and per-ally imports (`scroally/allies/<name>`).
