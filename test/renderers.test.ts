// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { getRenderer } from "../src/dom/renderers";
import { useLottie } from "../src/lottie";
import { useRive, type RiveInput } from "../src/rive";
import type { Ally, Entry } from "../src/types";
import { resolved } from "./helpers";

const entry = (play: string): Entry => ({ play });
const target = (art: NonNullable<Ally["file"]["art"]>) => ({
  el: document.createElement("div"),
  ally: { file: { schema: "scroally.ally/1" as const, id: "x", name: "X", extends: "winged", art } },
  behavior: resolved("bird"),
});

describe("Lottie renderer", () => {
  it("plays the segment named after each animation, preferring a view-specific one", () => {
    const animation = { loop: false as boolean | number, playSegments: vi.fn(), destroy: vi.fn() };
    const loadAnimation = vi.fn((_params: { path?: string; autoplay?: boolean }) => animation);
    useLottie({ loadAnimation });
    const r = getRenderer("lottie")!(target({ format: "lottie", src: "a.json", segments: { perch: [0, 10], flap: [10, 20], "flap:back": [20, 30] } }));

    expect(loadAnimation.mock.calls[0][0]).toMatchObject({ path: "a.json", autoplay: false });
    r.play(entry("perch"), "front");
    r.play(entry("perch"), "front"); // same segment: no restart
    r.play(entry("flap"), "back");
    r.play(entry("unknown"), "front"); // no segment: keep the current one
    expect(animation.playSegments.mock.calls).toEqual([[[0, 10], true], [[20, 30], true]]);
    r.destroy!();
    expect(animation.destroy).toHaveBeenCalled();
  });
});

describe("Rive renderer", () => {
  it("drives state machine inputs named after the animations, once loaded", () => {
    const inputs: RiveInput[] = [
      { name: "perch", type: 59, value: false, fire: vi.fn() },
      { name: "flap", type: 59, value: false, fire: vi.fn() },
      { name: "startle", type: 58, value: 0, fire: vi.fn() },
    ];
    let onLoad = () => {};
    const instance = { play: vi.fn(), stateMachineInputs: () => inputs, resizeDrawingSurfaceToCanvas: vi.fn(), cleanup: vi.fn() };
    useRive({
      Rive: class {
        constructor(params: { onLoad?: () => void }) {
          onLoad = params.onLoad!;
          return instance;
        }
      } as never,
    });
    const r = getRenderer("rive")!(target({ format: "rive", src: "a.riv", stateMachine: "Ally" }));

    r.play(entry("flap"), "back"); // before loading: remembered
    expect(inputs[1].value).toBe(false);
    onLoad();
    expect(inputs.map((i) => i.value)).toEqual([false, true, 0]);
    r.play(entry("startle"), "front");
    expect(inputs[2].fire).toHaveBeenCalled();
    r.destroy!();
    expect(instance.cleanup).toHaveBeenCalled();
  });

  it("needs a source file", () => {
    useRive({ Rive: class {} as never });
    expect(() => getRenderer("rive")!(target({ format: "rive" }))).toThrow(/needs "src"/);
  });
});
