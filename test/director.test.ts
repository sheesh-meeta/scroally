import { describe, expect, it } from "vitest";
import { Director } from "../src/engine/director";
import { resolved } from "./helpers";

const rocket = resolved("rocket");
const bird = resolved("bird");

describe("Director", () => {
  it("walks the rocket through its rest timeline", () => {
    const d = new Director(rocket, 0, () => 0);
    expect(d.resting(0)!.entry.play).toBe("hover");
    expect(d.resting(1300)!.entry.play).toBe("landed");
    expect(d.resting(4600)!.entry.play).toBe("refuel");
    expect(d.resting(5000)).toBeNull(); // same step, not time to swap yet
    expect(d.resting(8700)!.entry.play).toBe("systems-check"); // swapped, avoiding a repeat
    expect(d.resting(12100)!.entry.play).toBe("powered-down");
    expect(d.nextStepIn(12100)).toBeNull();
  });

  it("plays the wake animation after a long rest, not after a short one", () => {
    const d = new Director(rocket, 0);
    d.resting(2000); // landed: step 1
    expect(d.moving("up", "slow", 2100)!.key).toBe("wake");
    expect(d.moving("up", "slow", 2300)).toBeNull(); // still igniting
    expect(d.moving("up", "slow", 2600)!.entry.play).toBe("thrust");

    const short = new Director(rocket, 0);
    short.resting(500); // hover: step 0
    expect(short.moving("up", "slow", 600)!.entry.play).toBe("thrust");
  });

  it("rests differently at the edge of the page", () => {
    const d = new Director(rocket, 0);
    expect(d.resting(0, "bottom")!.entry.play).toBe("landed"); // on the ground: no hovering
    expect(new Director(resolved("balloon"), 0).resting(20000, "top")!.entry.play).toBe("ceiling");
  });

  it("the bird faces front and only turns its back when flying up", () => {
    const d = new Director(bird, 0);
    expect(d.resting(0)!.entry.view).toBe("front");
    expect(d.moving("up", "slow", 100)!.entry.view).toBe("back");
    expect(d.moving("down", "slow", 200)!.entry.view).toBe("front");
    expect(new Director(bird, 0, () => 0).resting(3600)!.entry).toMatchObject({ play: "peck", view: "front" });
  });
});
