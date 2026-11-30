import { describe, expect, it } from "vitest";
import { merge, movingEntry, resolveAlly, resolveCategory } from "../src/engine/resolve";
import type { Category } from "../src/types";
import { categories, lookup, resolved } from "./helpers";

describe("merge", () => {
  it("merges objects, replaces arrays, and changes one array item by index", () => {
    const base = { a: { b: 1, c: 2 }, list: [{ x: 1, y: 1 }, { x: 2 }], arr: [1, 2, 3] };
    merge(base, { a: { c: 3 }, list: { "0": { y: 9 } }, arr: [7] });
    expect(base).toEqual({ a: { b: 1, c: 3 }, list: [{ x: 1, y: 9 }, { x: 2 }], arr: [7] });
  });

  it("explains a wrong key when changing an array item", () => {
    expect(() => merge({ list: [1] }, { list: { first: 2 } })).toThrow(/use its number/);
  });
});

describe("resolveCategory", () => {
  it("follows extends, base first", () => {
    const local: Record<string, Category> = {
      ...categories,
      "sleepy-thruster": { id: "sleepy-thruster", extends: "thruster", wake: { fromStep: 0, play: "ignition", ms: 900 } },
    };
    const r = resolveCategory("sleepy-thruster", (id) => local[id]);
    expect(r.chain).toEqual(["thruster", "sleepy-thruster"]);
    expect(r.resting).toHaveLength(4);
    expect(r.wake).toMatchObject({ fromStep: 0, ms: 900 });
  });

  it("applies site customizations without changing the built-in definition", () => {
    const r = resolveCategory("thruster", lookup, (id) => (id === "thruster" ? [{ resting: { "3": { after: 30000 } } }] : []));
    expect(r.resting[3].after).toBe(30000);
    expect(categories.thruster.resting![3].after).toBe(12000);
  });

  it("reports loops and unknown categories", () => {
    const loop: Record<string, Category> = { a: { id: "a", extends: "b" }, b: { id: "b", extends: "a" } };
    expect(() => resolveCategory("a", (id) => loop[id])).toThrow(/loop/);
    expect(() => resolveCategory("nope", lookup)).toThrow(/unknown category/);
  });
});

describe("resolveAlly", () => {
  it("the rocket inherits everything from thruster, with labels from the library", () => {
    const m = resolved("rocket");
    expect(movingEntry(m, "down", "fast")).toMatchObject({ play: "retro-burn", label: "Retro-burn" });
    expect(m.edges?.bottom).toMatchObject({ play: "landed", label: "Landed" });
  });

  it("the bird adds pecking to the winged rest routine", () => {
    const step = resolved("bird").resting[1];
    expect(step.pick!.map((p) => p.play)).toEqual(["peck", "preen", "look"]);
    expect(step.pick![0].label).toBe("Pecking");
    expect(step.every).toBe(4000);
  });

  it("borrows empty moving slots from neighbors", () => {
    const local: Record<string, Category> = { min: { id: "min", moving: { up: { slow: { play: "go" } } }, resting: [{ after: 0, play: "sit" }] } };
    const m = resolveAlly({ schema: "scroally.ally/1", id: "x", name: "X", extends: "min" }, (id) => local[id]);
    expect(movingEntry(m, "up", "fast").play).toBe("go");
    expect(movingEntry(m, "down", "slow").play).toBe("go");
  });

  it("rejects a file without the schema", () => {
    expect(() => resolveAlly({ id: "x", name: "X", extends: "thruster" } as never, lookup)).toThrow(/schema/);
  });
});
