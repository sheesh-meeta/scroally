import type { Direction, Edge, Entry, ResolvedAlly, Speed } from "../types";
import { movingEntry } from "./resolve";

/** What to show. `key` names the slot: "up.fast", "rest.2", "edge.bottom", "wake". */
export interface Shown {
  key: string;
  entry: Entry;
}

/**
 * Decides what an ally plays, from movement and time. Has no DOM access:
 * give it times and it returns what changed, or null when nothing did.
 */
export class Director {
  phase: "rest" | "moving" = "rest";
  /** Current rest step, or -1 while moving. */
  step = 0;
  lastMove: number;
  wakeUntil = 0;
  current: Shown | null = null;
  /** Multiplies rest-step times: below 1 rests sooner (e.g. sleepier at night). */
  restScale = 1;
  private picked: Entry | null = null;
  private pickedAt = 0;

  constructor(readonly ally: ResolvedAlly, now: number, private random: () => number = Math.random) {
    this.lastMove = now;
  }

  /** The reader is scrolling. */
  moving(dir: Direction, speed: Speed, t: number): Shown | null {
    this.lastMove = t;
    let out: Shown | null = null;
    if (this.phase === "rest") {
      const w = this.ally.wake;
      if (w && this.step >= w.fromStep) {
        this.wakeUntil = t + w.ms;
        out = this.set("wake", w, true);
      }
      this.phase = "moving";
      this.step = -1;
    }
    if (t >= this.wakeUntil) out = this.set(`${dir}.${speed}`, movingEntry(this.ally, dir, speed)) ?? out;
    return out;
  }

  /** The reader is not scrolling. `edge` is set when the page is at its very top or bottom. */
  resting(t: number, edge: Edge | null = null): Shown | null {
    if (t < this.wakeUntil) return null;
    this.phase = "rest";
    const steps = this.ally.resting;
    const quiet = t - this.lastMove;
    let i = 0;
    while (i + 1 < steps.length && quiet >= steps[i + 1].after * this.restScale) i++;
    this.step = i;

    const edgeRest = edge ? this.ally.edges?.[edge] : undefined;
    if (edgeRest && i < (edgeRest.replaces ?? 1)) return this.set(`edge.${edge}`, edgeRest);

    const st = steps[i];
    const key = `rest.${i}`;
    if (!st.pick?.length) return this.set(key, st as Entry);

    if (this.current?.key !== key) this.picked = this.choose(st.pick);
    else if (st.every && t - this.pickedAt > st.every) this.picked = this.choose(st.pick, this.picked?.play);
    else return null;
    this.pickedAt = t;
    return this.set(key, { view: st.view, eyes: st.eyes, ...this.picked }, true);
  }

  /** Time until the next rest step, or null while moving or on the last step. */
  nextStepIn(t: number): { ms: number; label?: string } | null {
    const next = this.phase === "rest" ? this.ally.resting[this.step + 1] : undefined;
    if (!next) return null;
    return { ms: Math.max(0, next.after * this.restScale - (t - this.lastMove)), label: next.label ?? next.pick?.map((p) => p.label).join(" or ") };
  }

  private set(key: string, entry: Entry, force = false): Shown | null {
    if (!force && this.current?.key === key) return null;
    return (this.current = { key, entry });
  }

  private choose(list: Entry[], avoid?: string): Entry {
    const pool = list.length > 1 && avoid ? list.filter((x) => x.play !== avoid) : list;
    let r = this.random() * pool.reduce((sum, x) => sum + (x.weight ?? 1), 0);
    return pool.find((x) => (r -= x.weight ?? 1) <= 0) ?? pool[pool.length - 1];
  }
}
