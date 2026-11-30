import rigCss from "./styles/rig.css?inline";
import { Director, type Shown } from "./engine/director";
import { SpeedTracker } from "./engine/speed";
import { allEntries } from "./engine/resolve";
import { cssFor, getAlly, onRegistryChange, resolveAlly } from "./engine/registry";
import { prepareSvg } from "./engine/svg";
import type { Ally, Edge, Entry, ResolvedAlly } from "./types";

/** Loops pause after the last rest step has played this long, to save battery. */
const STILL_AFTER_MS = 60_000;
/** The expanded ally shrinks back this long after the last scroll, hover or drag. */
const COLLAPSE_AFTER_MS = 1400;
/** Within this share of either end of the page, `data-edge` is set (e.g. landing legs come out). */
const NEAR_EDGE = 0.12;

/* Lets the module load during server rendering, where HTMLElement doesn't exist. */
const Base = (typeof HTMLElement === "undefined" ? class {} : HTMLElement) as typeof HTMLElement;

/* The page's own scrollbar is hidden while at least one <scro-ally> is connected. */
let hidingNative = 0;
let hideStyle: HTMLStyleElement | null = null;
function hideNativeScrollbar(hide: boolean): void {
  hidingNative = Math.max(0, hidingNative + (hide ? 1 : -1));
  if (hidingNative && !hideStyle) {
    hideStyle = document.createElement("style");
    hideStyle.setAttribute("data-scroally", "");
    hideStyle.textContent =
      "@media screen and (not (forced-colors: active)) {" +
      " html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; } }";
    document.head.append(hideStyle);
  } else if (!hidingNative && hideStyle) {
    hideStyle.remove();
    hideStyle = null;
  }
}

/** Detail of the `scroally:change` event. */
export interface ScroallyChange {
  /** The slot playing: "up.slow", "down.fast", "rest.2", "edge.bottom", "wake" or "preview". */
  key: string;
  /** Animation name. */
  play: string;
  label?: string;
  view: string;
}

/**
 * `<scro-ally>` replaces the page's scrollbar with an ally. See the README for attributes.
 */
export class ScroallyElement extends Base {
  static observedAttributes = ["ally", "mode", "track", "zoom", "motion", "side", "inset-top", "inset-bottom"];

  private bar!: HTMLDivElement;
  private char!: HTMLDivElement;
  private thumb!: HTMLDivElement;
  private styles!: HTMLStyleElement;

  /** Set by setAlly(); otherwise the ally comes from the `ally` attribute. */
  private direct: Ally | null = null;
  private resolved: ResolvedAlly | null = null;
  private director: Director | null = null;
  private tracker = new SpeedTracker();
  private previewing = false;

  private connected = false;
  private running = false;
  private dragging = false;
  private hovering = false;
  private expanded = false;
  private lastActivity = 0;
  private pointer: { x: number; y: number } | null = null;
  /** Last eye offset written, as "x y". */
  private look = "";
  private view = "";
  private viewTarget = "";
  private timers: number[] = [];
  private easeTimer = 0;
  private interval = 0;
  private cleanup: (() => void)[] = [];
  private reduceQuery: MediaQueryList | null = null;
  private baseDPR = 1;

  /* Layout, in CSS px. */
  private trackH = 0;
  private thumbH = 0;
  private charW = 0;
  private charH = 0;
  private charTop = 0;
  private docH = 0;
  private edge: Edge | null = null;

  /** Smoothed scroll speed in px/s; negative when scrolling up. */
  get speed(): number {
    return this.tracker.v;
  }

  /** What is playing now. */
  get current(): ScroallyChange | null {
    return this.director?.current ? this.describe(this.director.current) : null;
  }

  /** The ally's resolved behavior: its category plus any changes. */
  get behavior(): ResolvedAlly | null {
    return this.resolved;
  }

  /** Time until the next rest step, while resting. */
  nextStep(): { ms: number; label?: string } | null {
    return this.director?.nextStepIn(performance.now()) ?? null;
  }

  /** Use an ally object directly, without registering it. */
  setAlly(ally: Ally): void {
    this.direct = ally;
    this.load();
  }

  /**
   * Hold one animation on screen, for example to try out new art. Pass null to go back to normal.
   * Returns the list of animations this ally can play.
   */
  preview(play: string | null): string[] {
    const entries = this.resolved ? allEntries(this.resolved) : [];
    const entry = entries.find((e) => e.play === play);
    this.previewing = !!entry;
    if (entry) this.render(entry, "preview");
    else if (this.director?.current) this.render(this.director.current.entry, this.director.current.key);
    return entries.map((e) => e.play);
  }

  connectedCallback(): void {
    if (!this.bar) this.build();
    this.connected = true;
    this.baseDPR = window.devicePixelRatio || 1;
    hideNativeScrollbar(true);
    this.listen();
    this.load();
    this.interval = window.setInterval(() => this.tick(), 200);
  }

  disconnectedCallback(): void {
    this.connected = false;
    this.running = false;
    hideNativeScrollbar(false);
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    clearInterval(this.interval);
    this.timers.forEach(clearTimeout);
    clearTimeout(this.easeTimer);
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (!this.connected || before === after) return;
    if (name === "ally") {
      this.direct = null;
      this.load();
    } else {
      this.applyOptions();
    }
  }

  /* ------------------------------------------------------------------ setup */

  private build(): void {
    const shadow = this.attachShadow({ mode: "open" });
    this.styles = document.createElement("style");
    this.bar = document.createElement("div");
    this.bar.className = "sa";
    this.bar.setAttribute("part", "bar");
    this.bar.setAttribute("aria-hidden", "true");
    this.bar.innerHTML = '<div class="sa-track" part="track"><div class="sa-thumb"></div></div><div class="sa-ally" part="ally"></div>';
    this.thumb = this.bar.querySelector(".sa-thumb")!;
    this.char = this.bar.querySelector(".sa-ally")!;
    shadow.append(this.styles, this.bar);
  }

  private load(): void {
    if (!this.connected) return;
    const id = this.getAttribute("ally") || "rocket";
    const ally = this.direct ?? getAlly(id);
    if (!ally) {
      console.warn(`Scroally: no ally "${id}". Import it (scroally/allies/${id}) or register it with registerAlly().`);
      return;
    }
    let svg: SVGSVGElement;
    try {
      this.resolved = resolveAlly(ally);
      svg = prepareSvg(ally.svg);
    } catch (err) {
      console.error(err);
      return;
    }
    this.styles.textContent = `${rigCss}\n${cssFor(ally, this.resolved.chain)}`;
    this.char.replaceChildren(svg);
    this.bar.dataset.ally = ally.file.id;
    this.bar.dataset.cat = this.resolved.chain.join(" ");
    this.view = this.viewTarget = "";
    this.previewing = false;
    const now = performance.now();
    this.director = new Director(this.resolved, now);
    this.tracker.reset(window.scrollY);
    this.applyOptions();
    this.show(this.director.resting(now, this.edge));
  }

  private applyOptions(): void {
    const motion = this.getAttribute("motion") ?? "auto";
    const reduce = motion === "reduce" || (motion === "auto" && !!this.reduceQuery?.matches);
    const side = this.getAttribute("side") ?? "auto";
    const rtl = getComputedStyle(document.documentElement).direction === "rtl";
    const track = this.getAttribute("track");
    Object.assign(this.bar.dataset, {
      mode: this.mode,
      track: track !== null && track !== "false" ? "on" : "off",
      motion: reduce ? "reduce" : "full",
      side: side === "left" || (side === "auto" && rtl) ? "left" : "right",
      expanded: "false",
    });
    this.expanded = false;
    this.layout();
  }

  private get mode(): "expand" | "overlay" {
    return this.getAttribute("mode") === "overlay" ? "overlay" : "expand";
  }

  /** Add an event listener that is removed when the element is disconnected. */
  private on(target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn as EventListener, opts);
    this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, opts));
  }

  private listen(): void {
    const passive = { passive: true };
    this.reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.on(this.reduceQuery, "change", () => this.applyOptions());
    this.on(window, "scroll", () => this.kick(), passive);
    this.on(window, "resize", () => this.layout());

    const resize = new ResizeObserver(() => this.contentResized());
    resize.observe(document.body);
    this.cleanup.push(() => resize.disconnect());

    this.on(document, "pointermove", (e: PointerEvent) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      this.updateEyes();
      if (e.pointerType === "mouse" && this.mode === "expand") {
        const reach = this.expanded ? this.charW + 20 : 28;
        const fromEdge = this.bar.dataset.side === "left" ? e.clientX : window.innerWidth - e.clientX;
        this.hovering = fromEdge <= reach;
        if (this.hovering) this.activity();
      }
    }, passive);
    // Touch screens have no cursor: the eyes look at the last tap instead.
    this.on(document, "pointerdown", (e: PointerEvent) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      this.updateEyes();
    }, passive);
    this.on(document.documentElement, "pointerleave", () => (this.hovering = false));

    this.listenForDrag();

    // Clicking the empty track pages up or down, like a native scrollbar.
    this.on(this.bar, "pointerdown", (e: PointerEvent) => {
      if (this.mode !== "expand" || e.composedPath().includes(this.char)) return;
      const y = e.clientY - this.bar.getBoundingClientRect().top;
      const behavior = this.bar.dataset.motion === "reduce" ? "auto" : "smooth";
      window.scrollBy({ top: (y < this.charTop ? -1 : 1) * window.innerHeight * 0.9, behavior });
    });

    const watchZoom = () => {
      const query = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      const changed = () => {
        query.removeEventListener("change", changed);
        this.layout();
        watchZoom();
      };
      query.addEventListener("change", changed);
      this.cleanup.push(() => query.removeEventListener("change", changed));
    };
    watchZoom();

    this.cleanup.push(onRegistryChange(() => this.load()));
  }

  private listenForDrag(): void {
    let startY = 0;
    let startScroll = 0;
    this.on(this.char, "pointerdown", (e: PointerEvent) => {
      if (e.button) return;
      this.dragging = true;
      startY = e.clientY;
      startScroll = window.scrollY;
      this.char.setPointerCapture(e.pointerId);
      this.bar.dataset.drag = "true";
      this.activity();
      e.preventDefault();
    });
    this.on(this.char, "pointermove", (e: PointerEvent) => {
      if (!this.dragging) return;
      const pxPerPx = Math.max(0, this.docH - window.innerHeight) / Math.max(1, this.trackH - this.thumbH);
      window.scrollTo(0, startScroll + (e.clientY - startY) * pxPerPx);
    });
    const end = () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.bar.dataset.drag = "false";
      this.activity();
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) this.on(this.char, type, end);
  }

  private activity(): void {
    this.lastActivity = performance.now();
    this.setData("still", "false");
    if (this.mode === "expand") this.setExpanded(true);
  }

  /* ----------------------------------------------------------------- layout */

  /** `inset-top` / `inset-bottom`: a number of px, or a selector for a sticky or fixed bar to stay clear of. */
  private inset(name: "inset-top" | "inset-bottom"): number {
    const value = this.getAttribute(name)?.trim();
    if (!value) return 0;
    if (/^\d+(\.\d+)?(px)?$/.test(value)) return parseFloat(value);
    const el = document.querySelector(value);
    if (!el || !["sticky", "fixed"].includes(getComputedStyle(el).position)) return 0;
    const r = el.getBoundingClientRect();
    return Math.max(0, name === "inset-top" ? r.bottom : window.innerHeight - r.top);
  }

  private layout(): void {
    const m = this.resolved;
    if (!m) return;
    const [vbW, vbH] = m.viewBox;
    const zoomFix = this.getAttribute("zoom") === "fixed" ? this.baseDPR / (window.devicePixelRatio || 1) : 1;
    const full = Math.min(
      window.innerWidth < 640 ? m.size.full * 0.78 : m.size.full,
      ((window.innerHeight / 4) * vbW) / vbH, // short windows: at most a quarter of the height
    );
    const compact = this.mode === "expand" && !this.expanded;
    this.charW = (compact ? m.size.compact : full) * zoomFix;
    this.charH = (this.charW * vbH) / vbW;

    const s = this.bar.style;
    s.setProperty("--cw", `${this.charW}px`);
    s.setProperty("--ch", `${this.charH}px`);
    s.setProperty("--rw", `${(compact ? 3 : 4) * zoomFix}px`);
    s.setProperty("--tw", `${this.charW + 8 * zoomFix}px`);
    s.top = `${this.inset("inset-top")}px`;
    s.bottom = `calc(${this.inset("inset-bottom")}px + env(safe-area-inset-bottom, 0px))`;
    this.bar.dataset.size = compact ? "compact" : "full";
    this.trackH = this.bar.clientHeight;
    this.docH = document.documentElement.scrollHeight;
    this.place(window.scrollY);
  }

  private place(y: number): void {
    const max = Math.max(0, this.docH - window.innerHeight);
    const p = max ? Math.min(1, Math.max(0, y / max)) : 0;
    this.thumbH = Math.min(this.trackH, Math.max(24, (this.trackH * window.innerHeight) / Math.max(this.docH, window.innerHeight)));
    const thumbTop = p * (this.trackH - this.thumbH);
    this.thumb.style.height = `${this.thumbH}px`;
    this.thumb.style.transform = `translateY(${thumbTop.toFixed(1)}px)`;
    this.charTop = Math.min(this.trackH - this.charH, Math.max(0, thumbTop + this.thumbH / 2 - this.charH / 2));
    this.char.style.transform = `translateY(${this.charTop.toFixed(1)}px)`;

    this.edge = !max ? null : p <= 0.001 ? "top" : p >= 0.999 ? "bottom" : null;
    this.setData("edge", !max ? "" : p > 1 - NEAR_EDGE ? "bottom" : p < NEAR_EDGE ? "top" : "");
    this.setData("overflow", String(max > 0));
  }

  /** The page grew or shrank (lazy images, infinite feeds): glide to the new spot instead of jumping. */
  private contentResized(): void {
    const docH = document.documentElement.scrollHeight;
    if (Math.abs(docH - this.docH) < 1) return;
    this.docH = docH;
    if (!this.running) {
      this.bar.dataset.easing = "true";
      clearTimeout(this.easeTimer);
      this.easeTimer = window.setTimeout(() => (this.bar.dataset.easing = "false"), 350);
    }
    this.place(window.scrollY);
  }

  private setExpanded(expand: boolean): void {
    expand &&= this.mode === "expand";
    if (expand === this.expanded) return;
    this.expanded = expand;
    this.bar.dataset.expanded = String(expand);
    this.layout();
  }

  /* ----------------------------------------------------------- motion loop */

  private kick(): void {
    this.activity();
    if (this.running) return;
    this.running = true;
    this.bar.dataset.easing = "false";
    requestAnimationFrame((t) => this.frame(t));
  }

  private frame(t: number): void {
    if (!this.running || !this.director) return;
    const y = window.scrollY;
    const s = this.tracker.sample(y, t, window.innerHeight);
    this.place(y);
    if (s.moving) this.show(this.director.moving(s.dir, s.speed, t));
    else if (t - this.director.lastMove > 150) this.show(this.director.resting(t, this.edge));

    const settled = Math.abs(s.v) < 1 && t - this.director.lastMove > 200 && t >= this.director.wakeUntil;
    if (settled && !this.dragging) {
      this.running = false;
      this.tracker.pause();
      return;
    }
    requestAnimationFrame((next) => this.frame(next));
  }

  /** Runs every 200 ms: rest timeline, collapsing, and pausing loops after a long rest. */
  private tick(): void {
    if (document.hidden || !this.director) return;
    const now = performance.now();
    if (!this.running) this.show(this.director.resting(now, this.edge));
    if (this.expanded && !this.hovering && !this.dragging && now - this.lastActivity > COLLAPSE_AFTER_MS) this.setExpanded(false);

    const steps = this.director.ally.resting;
    const lastStepFor = now - this.director.lastMove - steps[steps.length - 1].after;
    const still = this.director.phase === "rest" && this.director.step === steps.length - 1 && lastStepFor > STILL_AFTER_MS;
    this.setData("still", String(still));
  }

  private show(shown: Shown | null): void {
    if (shown && !this.previewing) this.render(shown.entry, shown.key);
  }

  private render(entry: Entry, key: string): void {
    this.setView(entry.view || this.resolved!.views[0]);
    this.bar.dataset.anim = entry.play;
    this.updateEyes();
    this.dispatchEvent(new CustomEvent<ScroallyChange>("scroally:change", { detail: this.describe({ key, entry }) }));
  }

  private describe({ key, entry }: Shown): ScroallyChange {
    return { key, play: entry.play, label: entry.label, view: entry.view || this.resolved?.views[0] || "" };
  }

  /** Switch views with a quick turn: squash, swap at the midpoint, unsquash. */
  private setView(target: string): void {
    if (target === this.viewTarget) return;
    this.viewTarget = target;
    this.timers.forEach(clearTimeout);
    const swap = () => {
      this.view = this.viewTarget;
      this.bar.dataset.view = this.view;
      this.char.querySelectorAll(".view").forEach((g) => g.classList.toggle("view-on", g.classList.contains(`view-${this.view}`)));
      this.updateEyes();
    };
    if (!this.view || this.bar.dataset.motion === "reduce") return swap();
    this.bar.dataset.turning = "false";
    void this.bar.offsetWidth; // restart the turn animation
    this.bar.dataset.turning = "true";
    this.timers = [window.setTimeout(swap, 90), window.setTimeout(() => (this.bar.dataset.turning = "false"), 200)];
  }

  private updateEyes(): void {
    const eyes = this.resolved?.eyes;
    const anchor = eyes?.anchor[this.view];
    const following = this.previewing || this.director?.current?.entry.eyes === "follow";
    let ex = 0;
    let ey = 0;
    if (eyes && anchor && following && this.pointer) {
      const r = this.char.getBoundingClientRect();
      const dx = this.pointer.x - (r.left + r.width * anchor[0]);
      const dy = this.pointer.y - (r.top + r.height * anchor[1]);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 120) * eyes.range;
      ex = (dx / dist) * reach;
      ey = (dy / dist) * reach;
    }
    const look = `${ex.toFixed(2)} ${ey.toFixed(2)}`;
    if (look === this.look) return;
    this.look = look;
    this.char.style.setProperty("--ex", ex.toFixed(2));
    this.char.style.setProperty("--ey", ey.toFixed(2));
  }

  /** Set a data attribute on the bar only when it changes, so the browser doesn't recheck styles for nothing. */
  private setData(key: string, value: string): void {
    if (this.bar.dataset[key] !== value) this.bar.dataset[key] = value;
  }
}
