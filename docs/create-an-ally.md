# Create your own ally

You don't write any animation code to make an ally. You draw the art, name a few layers, and pick a **category**. The category already knows how that kind of character moves, rests and wakes up.

## 1. Pick a category

| Category | For | Parts to name |
|---|---|---|
| `winged` | birds, bats, bees, butterflies | `p-wing-l`, `p-wing-r` · optional `p-head`, `p-eyes`, `p-eyes-closed`, `p-legs`, `p-food` |
| `thruster` | rockets, jetpacks, UFOs | `p-flame` · optional `p-legs`, `p-chute`, `p-pad`, `p-beacon`, `p-window`, `p-eyes` |
| `walker` | cats, dogs, mice, hikers | `p-arm-l`, `p-arm-r` · optional `p-leg-l`, `p-leg-r`, `p-head`, `p-eyes`, `p-tail` |
| `climber` | spiders, geckos, beetles | `p-leg-l`, `p-leg-r` (all legs on each side as one group) · optional `p-eyes`, `p-web` (the thread is drawn for you, from the top of the track) |
| `aircraft` | planes, helicopters, drones | `p-prop` · optional `p-prop-blur`, `p-lights`, `p-shadow`, `p-eyes` |
| `swimmer` | fish, tadpoles, submarines | `p-tail` · optional `p-fin-l`, `p-fin-r`, `p-eyes`, `p-bubbles` |
| `roller` | balls, wheels, marbles | `p-spin` (the part that turns) · optional `p-body`, `p-shine`, `p-shadow` |
| `floater` | balloons, leaves, ghosts | `p-body` · optional `p-string`, `p-shine` |
| `canopy` | parachutists, paragliders, dandelion seeds | `p-canopy` · optional `p-cords`, `p-pack`, `p-arm-l`, `p-arm-r`, `p-leg-l`, `p-leg-r`, `p-head`, `p-eyes`, `p-shadow` |

Each category's full behavior is in `src/categories/<name>/category.json`. The behavior table on the [demo page](https://sheesh-meeta.github.io/scroally/) shows it in plain words.

## 2. Draw it

Use any vector tool: Figma, Illustrator, Inkscape, or a text editor.

- **Canvas:** 64 wide × 100 tall, with the character's middle at about (32, 52). Leave room around it for things like speed lines and a parachute.
- **Name the moving layers** with the part names from the table. Design tools save layer names as ids, and Scroally reads them, so a layer named `p-wing-l` works as it is. Two layers with the same name are fine (Figma exports them as `p-wing-l_2`).
- **Wrap the whole character** in three nested groups named `p-root`, `p-tilt` and `p-move`. Categories use them for whole-body motion like bobbing, tilting and turning.
- **Two-sided characters** (only `winged` today): put each side in its own group named `view-front` and `view-back`.
- **Eyes:** put the pupils in a layer named `p-pupil` inside `p-eyes`, and they follow the cursor. Draw closed eyes in `p-eyes-closed` for sleeping.
- **Tiny details** (whiskers, rivets, cheeks): add `class="detail"` to hide them when the ally is shown small.

Parts turn around their own natural joint: wings at the shoulder, arms and legs at the top, heads at the neck, tails at the base. Draw each part in its resting position and Scroally does the rest.

The easiest start is a template: open the [demo page](https://sheesh-meeta.github.io/scroally/#studio), choose a category and press **Load this category's template**. Or copy `src/allies/<name>/ally.svg`.

## 3. Try it without writing code

On the demo page, paste your SVG into the **Ally studio**, choose the category, and press **Try it on this page**. Your ally replaces the scrollbar right there. The studio lists anything missing in plain words, such as *"the art has no part named p-wing-l"*. Use **Every animation** to check each pose.

## 4. Use it on your site

```js
import { registerAlly } from "scroally";
import batSvg from "./bat.svg?raw"; // or paste the SVG text as a string

registerAlly({
  file: { schema: "scroally.ally/1", id: "bat", name: "Bat", extends: "winged" },
  svg: batSvg,
  css: `:host { --bat-body: #3b2f4a; } .body { fill: var(--bat-body); }`,
});
```

```html
<scro-ally ally="bat"></scro-ally>
```

`registerAlly()` returns the same check as the studio and logs any problems in the browser console.

## 5. Change what it does (optional)

If a category is almost right, change only the part that isn't. A bat sleeps hanging upside down, so give its last rest step its own animation:

```json
{
  "schema": "scroally.ally/1",
  "id": "bat",
  "name": "Bat",
  "extends": "winged",
  "override": {
    "resting": { "2": { "play": "hang" } }
  }
}
```

`"2"` means the third rest step; only that step changes. To add a new animation like `hang`, give the ally CSS for it:

```css
.sa-ally[data-anim="hang"] .p-root { transform: rotate(180deg); }
```

See [format.md](format.md) for every field, and [CONTRIBUTING.md](../CONTRIBUTING.md) to add your ally to Scroally itself.

## Animating it yourself with Lottie or Rive

If you'd rather animate in After Effects (Lottie) or Rive, you can. Export one animation per moment (or one Rive state machine), and point the ally file at it. Scroally decides *when* each plays; your file decides how it looks. See [format.md](format.md#lottie-and-rive).

## Share it

Add your ally to the [gallery](gallery.md) so others can use it.

## Characters you don't own

Scroally ships only original characters. If you load a character you don't own, such as one from a film or a brand, you are responsible for having the right to use it.
