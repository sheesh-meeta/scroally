# Scroally

**A scrollbar with an ally in it.** Scroally (scroll + ally) replaces your page's scrollbar with a small animated character. It climbs when you scroll up, dives when you scroll fast, and rests in its own way when you stop. A rocket lands and powers down, a bird perches and falls asleep, and a balloon presses against the top of the page.

It is still a scrollbar: it shows where you are, and you can drag it. Native scrolling is untouched, so the keyboard, screen readers and touch scrolling keep working.

[Try it on the demo page](https://sheesh-meeta.github.io/scroally/)

## Quick start

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/scroally@1/dist/index.js"></script>
<scro-ally ally="rocket"></scro-ally>
```

Or with npm:

```bash
npm install scroally
```

```js
import "scroally";
```

Then put `<scro-ally>` directly inside `<body>`. For React, Vue, Svelte and Angular, see [docs/frameworks.md](docs/frameworks.md).

## Allies

| Ally | Category | Moves | Rests |
|---|---|---|---|
| `rocket` | thruster | thrusts up, parachutes down, brakes with its engine | hovers, lands, refuels, powers down |
| `bird` | winged | turns its back to fly up, flutters down | perches, pecks, preens, sleeps |
| `cat` | walker | climbs paw over paw, creeps down | sits, grooms, naps |
| `spider` | climber | crawls up, lowers itself on a thread | clings, weaves a web, keeps still |
| `plane` | aircraft | points where it flies | circles, lands, parks while the pilot naps |
| `fish` | swimmer | swims tail first, sinks gently | hovers, blows bubbles, rests |
| `ball` | roller | bounces up, rolls down | settles with a wobble, sits still |
| `balloon` | floater | rises easily, drifts down | bobs, sways, presses against the top |

**Make your own:** draw it in any design tool, name a few layers, and pick a category. No animation code needed. See [docs/create-an-ally.md](docs/create-an-ally.md).

## Options

| Attribute | Values | Default |
|---|---|---|
| `ally` | Any ally id | `rocket` |
| `mode` | `expand`: small until you scroll or point at the edge · `overlay`: always full size | `expand` |
| `track` | Present: show a thin track behind the ally | off |
| `zoom` | `scale`: grows with browser zoom, like a native scrollbar · `fixed`: same size on screen | `scale` |
| `motion` | `auto`: follows the device's reduced-motion setting · `reduce` · `full` | `auto` |
| `side` | `auto`: left on right-to-left pages · `left` · `right` | `auto` |
| `inset-top`, `inset-bottom` | Pixels (`64`), or a selector for a sticky or fixed bar (`#header`) | none |

**Colors:** each ally exposes its colors as CSS custom properties, for example `scro-ally { --rocket-accent: #e11d48; }`. The names are at the top of each ally's `ally.css`.

## JavaScript

```js
const el = document.querySelector("scro-ally");

el.addEventListener("scroally:change", (e) => console.log(e.detail)); // { key, play, label, view }
el.speed;            // scroll speed in px/s, negative when going up
el.current;          // what is playing now
el.nextStep();       // time until the next rest step
el.preview("dive");  // hold one animation on screen; preview(null) to go back
```

| Function | What it does |
|---|---|
| `registerAlly(ally)` | Adds an ally. Returns a check of its art. |
| `checkAlly(ally)` | Checks an ally's art against its category, in plain words. |
| `customizeCategory(id, changes)` | Changes a category on this site only. |
| `defineCategory(category, css)` | Adds a category, or builds one on top of another with `extends`. |
| `resetCategory(id)` | Undoes this site's customizations. |

All functions are exported from `scroally` and `scroally/core`.

### Smaller bundles

`scroally` includes all eight allies. To ship only what you use:

```js
import "scroally/core";
import "scroally/allies/bird";
```

## How it decides what to play

The ally's **category** holds the shared behavior: four moving slots (up or down, slow or fast), a timeline of rest steps, and an optional wake-up animation. An ally names its category and changes only what doesn't fit. Speed is measured against the window height, so a phone and a large monitor feel the same. The full format is in [docs/format.md](docs/format.md).

## Accessibility and performance

- Native scrolling is not replaced, only the drawing of the scrollbar. The ally is hidden from screen readers.
- Reduced motion keeps the poses and stops looping animation.
- In Windows High Contrast mode and when printing, the native scrollbar comes back.
- The animation loop only runs while the page is moving, and loops pause after a long rest.
- On Windows and Linux the native scrollbar takes up space, so hiding it can shift the page slightly as Scroally loads. To avoid that, add `html { scrollbar-width: none; }` to your own CSS.

## Characters

Scroally ships only original characters. If you load a character you don't own, you are responsible for having the right to use it.

## Develop

```bash
npm install
npm run dev        # demo page with the ally studio
npm run check      # types, unit tests, build
npm run test:e2e   # browser tests
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
