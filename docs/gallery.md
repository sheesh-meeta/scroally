# Ally gallery

Allies made by the community. To add yours, open a [Share your ally](https://github.com/sheesh-meeta/scroally/issues/new?template=share-ally.yml) issue, or send a pull request that adds a row below.

Every ally here must be original work, with a license that lets others use it.

## Built in

| Ally | Category | By |
|---|---|---|
| rocket | thruster | Scroally |
| bird | winged | Scroally |
| cat | walker | Scroally |
| spider | climber | Scroally |
| plane | aircraft | Scroally |
| fish | swimmer | Scroally |
| ball | roller | Scroally |
| balloon | floater | Scroally |
| parachute | canopy | Scroally |

## Community

| Ally | Category | By | License | Link |
|---|---|---|---|---|
| *Yours could be first.* | | | | |

## Using a gallery ally

Download its files (`ally.json`, `ally.svg`, and `ally.css` if it has one), then:

```js
import { registerAlly } from "scroally";
import file from "./ally.json";
import svg from "./ally.svg?raw";
import css from "./ally.css?raw";

registerAlly({ file, svg, css });
```
