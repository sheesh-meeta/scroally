# File format

Schemas: `scroally.ally/1` and `scroally.category/1`.

## How behavior is put together

1. **Category**: shared behavior for a family of characters, as JSON (`category.json`) plus the animations as CSS (`category.css`).
2. **Site customization**: `customizeCategory(id, changes, css?)` changes a category on one site only. `defineCategory({ id, extends, ... })` makes a new category from an existing one.
3. **Ally**: one character. It names its category with `extends` and may add an `override`.

The engine combines them in that order: the category chain (base first), this site's customizations, then the ally's `override`.

### Merge rules

These apply to `extends`, `customizeCategory()` and `override`:

- Objects merge key by key.
- Lists are replaced whole.
- An object whose keys are numbers changes single list items: `"resting": { "1": { "after": 600 } }` changes only the second rest step.

## Category

| Field | Meaning |
|---|---|
| `id` | Name allies use in `extends`. |
| `extends` | Optional parent category. |
| `about` | One-sentence description. |
| `parts` | `required` and `optional` part names. The art uses them as `p-<name>` classes or layer ids. |
| `views` | Sides the art has, such as `["front", "back"]`. The first is the default. |
| `eyes` | Optional. `range` (how far pupils move, in art units) and `anchor`: where the eyes sit per view, as `[x, y]` fractions of the art box. |
| `moving` | `up` / `down` × `slow` / `fast`, each an entry. Empty slots borrow from the other speed, then the other direction. |
| `resting` | Ordered rest steps. Each has `after` (ms since scrolling stopped) and either `play`, or `pick` (weighted list) with `every` (ms between new picks). |
| `wake` | Optional entry with `fromStep` and `ms`: plays before moving again once the rest reached that step. |
| `edges` | Optional `top` / `bottom` entries for resting at the very top or bottom of the page. `replaces` says how many of the first rest steps it replaces (default 1). |
| `library` | `{ "animation": ["Label", "Description"] }` for every animation the category's CSS defines. |

An **entry** is `{ "play": "name", "view"?: "front", "eyes"?: "follow", "label"?: "…", "about"?: "…", "weight"?: 1 }`.

Speed: "fast" starts above 1.8 window heights per second and ends below 1.2, so the ally doesn't flicker between the two.

## Ally

| Field | Meaning |
|---|---|
| `schema` | `"scroally.ally/1"` |
| `id`, `name` | Identifier and display name. |
| `extends` | Category id. |
| `version`, `author`, `license` | Metadata. Shared allies should have a license. |
| `art` | `{ "format": "svg", "file"?: "ally.svg", "viewBox"?: [64, 100] }`, or Lottie / Rive fields (below) |
| `size` | `{ "full": 44, "compact": 16 }`: width in CSS px at full size and before it expands. |
| `override` | Changes to the category, using the merge rules. |

In code, an ally is `{ file, svg, css? }`: the JSON above, the SVG text, and optional CSS for its colors.

## Lottie and Rive

Call `useLottie(lottie)` from `scroally/lottie` or `useRive(rive)` from `scroally/rive` first.

| Field in `art` | Meaning |
|---|---|
| `format` | `"lottie"` or `"rive"` |
| `src` | URL of the animation file. Lottie can take `data` (the JSON itself) instead. |
| `segments` | Lottie: `{ "flap": [0, 24], "flap:back": [25, 49] }`, frames per animation, optionally per view. Missing animations keep the previous segment playing. |
| `stateMachine` | Rive: a state machine with a boolean or trigger input named after each animation. The playing one is set to true (or fired). Without it, Rive plays the animation with that name. |

Category CSS doesn't apply to Lottie or Rive art; the animation file does the drawing. `registerRenderer(format, renderer)` adds other formats the same way.

## Writing category CSS

Animations are plain CSS rules on each ally's element (`.sa-ally`), keyed by attributes the engine sets:

| Attribute on `.sa-ally` | Value |
|---|---|
| `data-anim` | The animation playing now. |
| `data-cat` | The category chain, space-separated. Match with `[data-cat~="winged"]`. |
| `data-view` | The side showing now. |
| `data-edge` | `top` or `bottom` within 12% of either end of the page. |
| `data-phase` | `moving` or `rest`. |

On the bar (`.sa`): `data-size` (`compact` or `full`), `data-motion` (`reduce` switches loops off for you), `data-mood` (`night` or `day`), `data-axis` (`y` or `x`).

```css
.sa-ally[data-anim="flap"] .p-wing-l { animation: my-flap .36s ease-in-out infinite alternate; }
```

Every ally also has a **tether** (`.sa-tether`): a line from the start of the track down to the ally, hidden until a category shows it (`opacity: 1`). Set where it meets the ally with `--tether-y` (default `40%` of the ally's height) and its color with `--scroally-tether`. The climber category uses it for the spider's thread.

Shared keyframes you can use: `sa-warp`, `sa-bob`, `sa-hover`, `sa-shake`, `sa-sway`, `sa-sway-s`, `sa-breathe`, `sa-scan`, `sa-streak`, `sa-z`, `sa-blink`, `sa-startle`, `sa-rise`. They are defined in `src/styles/rig.css`.
