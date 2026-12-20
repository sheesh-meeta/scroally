import { Director, type Shown } from "../engine/director";
import { resolveAlly } from "../engine/registry";
import { allEntries } from "../engine/resolve";
import type { Ally, Entry, ResolvedAlly } from "../types";
import { getRenderer, type RenderInstance } from "./renderers";

/** Detail of the `scroally:change` event. */
export interface ScroallyChange {
  /** The ally playing. */
  ally: string;
  /** The slot playing: "up.slow", "down.fast", "rest.2", "edge.bottom", "wake" or "preview". */
  key: string;
  /** Animation name. */
  play: string;
  label?: string;
  view: string;
}

const CONFETTI = ["#FF5D73", "#FFC93C", "#2F5BFF", "#2FBF5B", "#A66CFF", "#FF8A1F", "#3DC6FF", "#FF5D73"];

/** One ally on screen: its art, what it plays, which side it shows, where it looks. */
export class Rider {
  readonly el = document.createElement("div");
  private art = document.createElement("div");
  ally: Ally | null = null;
  behavior: ResolvedAlly | null = null;
  director: Director | null = null;
  /** Position along the track, in px. */
  pos = 0;
  private instance: RenderInstance | null = null;
  private entry: Entry | null = null;
  private previewing = false;
  private view = "";
  private viewTarget = "";
  private timers: number[] = [];
  private flashTimer = 0;
  private look = "";

  constructor(private onChange: ((change: ScroallyChange) => void) | null, companion = false) {
    this.el.className = companion ? "sa-ally companion" : "sa-ally";
    this.el.setAttribute("part", companion ? "companion" : "ally");
    this.art.className = "sa-art";
    const confetti = document.createElement("div");
    confetti.className = "sa-confetti";
    confetti.innerHTML = CONFETTI.map((c, i) => {
      const angle = (i / CONFETTI.length) * Math.PI * 2;
      return `<i style="--c:${c};--x:${Math.round(Math.cos(angle) * 34)}px;--y:${Math.round(Math.sin(angle) * 34 - 18)}px;--r:${i * 70}deg"></i>`;
    }).join("");
    const tether = document.createElement("div");
    tether.className = "sa-tether";
    this.el.append(tether, this.art, confetti);
  }

  /** Show an ally. Throws if its art can't be drawn. */
  load(ally: Ally, now: number): void {
    const behavior = resolveAlly(ally);
    const format = ally.file.art?.format ?? "svg";
    const renderer = getRenderer(format);
    if (!renderer) throw new Error(`Scroally: "${format}" art needs its add-on, e.g. useLottie() from "scroally/lottie"`);
    const instance = renderer({ el: this.art, ally, behavior });
    this.instance?.destroy?.();
    this.instance = instance;
    this.ally = ally;
    this.behavior = behavior;
    this.director = new Director(behavior, now);
    this.entry = null;
    this.previewing = false;
    this.view = this.viewTarget = "";
    this.look = "";
    Object.assign(this.el.dataset, { ally: ally.file.id, cat: behavior.chain.join(" ") });
  }

  show(shown: Shown | null): void {
    if (shown && !this.previewing) this.render(shown.entry, shown.key);
  }

  /** Hold one animation on screen; null goes back to normal. Returns every animation this ally has. */
  preview(play: string | null): string[] {
    const entries = this.behavior ? allEntries(this.behavior) : [];
    const entry = entries.find((e) => e.play === play);
    this.previewing = !!entry;
    if (entry) this.render(entry, "preview");
    else if (this.director?.current) this.render(this.director.current.entry, this.director.current.key);
    return entries.map((e) => e.play);
  }

  setData(key: string, value: string): void {
    if (this.el.dataset[key] !== value) this.el.dataset[key] = value;
  }

  /** Play a one-off effect ("jump" or "celebrate") by restarting its CSS animation. */
  flash(effect: "jump" | "celebrate", ms: number): void {
    this.el.dataset[effect] = "false";
    void this.el.offsetWidth;
    this.el.dataset[effect] = "true";
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => (this.el.dataset[effect] = "false"), ms);
  }

  /** Point the eyes at a spot on screen, when the current animation follows the cursor. */
  updateEyes(pointer: { x: number; y: number } | null): void {
    const eyes = this.behavior?.eyes;
    const anchor = eyes?.anchor[this.view];
    const following = this.previewing || this.director?.current?.entry.eyes === "follow";
    let ex = 0;
    let ey = 0;
    if (eyes && anchor && following && pointer) {
      const r = this.el.getBoundingClientRect();
      const dx = pointer.x - (r.left + r.width * anchor[0]);
      const dy = pointer.y - (r.top + r.height * anchor[1]);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 120) * eyes.range;
      ex = (dx / dist) * reach;
      ey = (dy / dist) * reach;
    }
    const look = `${ex.toFixed(2)} ${ey.toFixed(2)}`;
    if (look === this.look) return;
    this.look = look;
    this.instance?.look?.(ex, ey);
  }

  destroy(): void {
    this.timers.forEach(clearTimeout);
    clearTimeout(this.flashTimer);
    this.instance?.destroy?.();
    this.el.remove();
  }

  private render(entry: Entry, key: string): void {
    this.entry = entry;
    this.setData("anim", entry.play);
    this.setView(entry.view || this.behavior!.views[0]);
    this.instance?.play(entry, this.view);
    this.onChange?.({ ally: this.ally!.file.id, key, play: entry.play, label: entry.label, view: this.viewTarget });
  }

  /** Switch sides with a quick turn: squash, swap at the midpoint, unsquash. */
  private setView(target: string): void {
    if (target === this.viewTarget) return;
    this.viewTarget = target;
    this.timers.forEach(clearTimeout);
    const swap = () => {
      this.view = this.viewTarget;
      this.setData("view", this.view);
      if (this.entry) this.instance?.play(this.entry, this.view);
    };
    const reduce = this.el.closest<HTMLElement>(".sa")?.dataset.motion === "reduce";
    if (!this.view || reduce) return swap();
    this.setData("turning", "false");
    void this.el.offsetWidth; // restart the turn animation
    this.setData("turning", "true");
    this.timers = [window.setTimeout(swap, 90), window.setTimeout(() => this.setData("turning", "false"), 200)];
  }
}
