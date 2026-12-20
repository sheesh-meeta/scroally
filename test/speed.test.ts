import { describe, expect, it } from "vitest";
import { SpeedTracker } from "../src/engine/speed";

const VH = 800;

/** Scroll `px` per 16 ms frame, `frames` times, starting at `y` and time `t`. */
function scroll(tracker: SpeedTracker, y: number, px: number, frames: number, t = 0) {
  let s = tracker.sample(y, t, VH);
  for (let i = 1; i <= frames; i++) s = tracker.sample(y + px * i, t + 16 * i, VH);
  return { s, y: y + px * frames, t: t + 16 * frames };
}

describe("SpeedTracker", () => {
  it("tells slow from fast, relative to the window height", () => {
    expect(scroll(new SpeedTracker(), 0, 4, 30).s).toMatchObject({ moving: true, dir: "down", speed: "slow" }); // 250 px/s
    expect(scroll(new SpeedTracker(), 5000, -40, 30).s).toMatchObject({ moving: true, dir: "up", speed: "fast" }); // 2500 px/s
  });

  it("stays fast until speed drops below the lower threshold", () => {
    const tr = new SpeedTracker();
    const a = scroll(tr, 0, 40, 30); // 2500 px/s
    const b = scroll(tr, a.y, 20, 40, a.t); // 1250 px/s: between 960 and 1440
    expect(b.s.speed).toBe("fast");
    expect(scroll(tr, b.y, 10, 40, b.t).s.speed).toBe("slow"); // 625 px/s
  });

  it("ignores jumps of more than 1.5 screens in one frame, but reports them as a warp", () => {
    const tr = new SpeedTracker();
    tr.sample(0, 0, VH);
    expect(tr.sample(5000, 16, VH)).toMatchObject({ moving: false, warp: true });
  });

  it("reports a warp for extreme speed, like a smooth-scrolled End key", () => {
    expect(scroll(new SpeedTracker(), 0, 120, 30).s.warp).toBe(true); // 7500 px/s, over 6 screens per second
    expect(scroll(new SpeedTracker(), 0, 40, 30).s.warp).toBe(false); // 2500 px/s: just fast
  });

  it("counts the first frame after the loop restarts", () => {
    const tr = new SpeedTracker();
    tr.sample(0, 0, VH);
    tr.pause();
    expect(tr.sample(60, 1000, VH).moving).toBe(true);
  });
});
