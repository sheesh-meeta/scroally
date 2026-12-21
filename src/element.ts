import rigCss from "./styles/rig.css?inline";
import { SpeedTracker } from "./engine/speed";
import { cssFor, getAlly, onRegistryChange } from "./engine/registry";
import type { Ally, Edge, ResolvedAlly } from "./types";
import { Rider, type ScroallyChange } from "./dom/rider";
import { createScroller, hideNativeScrollbar, type Scroller } from "./dom/scroller";

export type { ScroallyChange } from "./dom/rider";

/** Loops pause after the last rest step has played this long, to save battery. */
const STILL_AFTER_MS = 60_000;
/** The expanded ally shrinks back this long after the last scroll, hover or drag. */
const COLLAPSE_AFTER_MS = 1400;
/** Within this share of either end, `data-edge` is set (e.g. landing legs come out). */
const NEAR_EDGE = 0.12;
/** Night mood: from 22:00 to 06:00 local time, rest steps come twice as fast. */
const isNight = (hour: number) => hour >= 22 || hour < 6;

/* Lets the module load during server rendering, where HTMLElement doesn't exist. */
const Base = (typeof HTMLElement === "undefined" ? class {} : HTMLElement) as typeof HTMLElement;

const storage = {
  get(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string | null): void {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* storage blocked: the choice lasts until the page reloads */ }
  },
};

/**
 * `<scro-ally>` replaces a scrollbar with an ally: the page's by default, or a scrolling
 * element's with `for="#selector"`. See the README for every attribute.
 */
export class ScroallyElement extends Base {
  static observedAttributes = [
    "ally", "companion", "for", "axis", "mode", "track", "zoom", "motion", "side",
    "inset-top", "inset-bottom", "toggle", "celebrate", "mood",
  ];

  private bar!: HTMLDivElement;
  private thumb!: HTMLDivElement;
  private toast!: HTMLDivElement;
  private styles!: HTMLStyleElement;
  private leader!: Rider;
  private companion: Rider | null = null;
  /** Set by setAlly(); otherwise the ally comes from the `ally` attribute or the section in view. */
  private direct: Ally | null = null;
  private sectionAlly: string | null = null;
  private sections: HTMLElement[] = [];

  private scroller: Scroller | null = null;
  private tracker = new SpeedTracker();
  private connected = false;
  private off = false;
  private running = false;
  private dragging = false;
  private hovering = false;
  private expanded = false;
  private lastActivity = 0;
  private lastFrame = 0;
  private lastSectionCheck = 0;
  private warpUntil = 0;
  private celebrateArmed = false;
  private pointer: { x: number; y: number } | null = null;
  private baseDPR = 1;
  private interval = 0;
  private easeTimer = 0;
  private toastTimer = 0;
  private cleanup: (() => void)[] = [];
  private scrollerCleanup: (() => void)[] = [];
  private reduceQuery: MediaQueryList | null = null;

  /* Layout along the axis, in CSS px. */
  private trackLen = 0;
  private thumbLen = 0;
  private charW = 0;
  private charH = 0;
  private content = 0;
  private edge: Edge | null = null;

  /** Smoothed scroll speed in px/s; negative toward the start (up or left). */
  get speed(): number {
    return this.tracker.v;
  }

  /** What the ally is playing now. */
  get current(): ScroallyChange | null {
    const r = this.leader;
    const now = r?.director?.current;
    if (!now || !r.ally) return null;
    return { ally: r.ally.file.id, key: now.key, play: now.entry.play, label: now.entry.label, view: r.el.dataset.view ?? "" };
  }

  /** The ally's resolved behavior: its category plus any changes. */
  get behavior(): ResolvedAlly | null {
    return this.leader?.behavior ?? null;
  }

  /** False when the visitor hid the ally (with the `toggle` button) or the site turned it off. */
  get enabled(): boolean {
    return !this.off;
  }

  set enabled(on: boolean) {
    this.setEnabled(on, false);
  }

  /** Time until the next rest step, while resting. */
  nextStep(): { ms: number; label?: string } | null {
    return this.leader?.director?.nextStepIn(performance.now()) ?? null;
  }

  /** Use an ally object directly, without registering it. */
  setAlly(ally: Ally): void {
    this.direct = ally;
    this.load();
  }

  /** Hold one animation on screen, e.g. to try out art. Pass null to go back to normal. Returns every animation the ally has. */
  preview(play: string | null): string[] {
    return this.leader?.preview(play) ?? [];
  }

  connectedCallback(): void {
    if (!this.bar) this.build();
    this.connected = true;
    this.baseDPR = window.devicePixelRatio || 1;
    this.listen();
    this.setupScroller();
    this.interval = window.setInterval(() => this.tick(), 200);
  }

  disconnectedCallback(): void {
    this.connected = false;
    this.running = false;
    this.teardownScroller();
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    clearInterval(this.interval);
    clearTimeout(this.easeTimer);
    clearTimeout(this.toastTimer);
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (!this.connected || before === after) return;
    if (name === "for" || name === "axis" || name === "toggle") this.setupScroller();
    else if (name === "ally" || name === "companion") {
      if (name === "ally") this.direct = null;
      this.load();
    } else this.applyOptions();
  }

  /* ------------------------------------------------------------------ setup */

  private build(): void {
    const shadow = this.attachShadow({ mode: "open" });
    this.styles = document.createElement("style");
    this.bar = document.createElement("div");
    this.bar.className = "sa";
    this.bar.setAttribute("part", "bar");
    this.bar.innerHTML =
      '<div class="sa-track" part="track" aria-hidden="true"><div class="sa-thumb"></div></div>' +
      '<button class="sa-close" part="toggle" type="button" aria-label="Hide the scroll ally">×</button>';
    this.thumb = this.bar.querySelector(".sa-thumb")!;
    this.bar.querySelector(".sa-close")!.addEventListener("click", () => this.setEnabled(false, true));
    this.leader = new Rider((change) => this.dispatchEvent(new CustomEvent("scroally:change", { detail: change })));
    this.leader.el.setAttribute("aria-hidden", "true");
    this.bar.append(this.leader.el);

    this.toast = document.createElement("div");
    this.toast.className = "sa-toast";
    this.toast.setAttribute("part", "toast");
    this.toast.setAttribute("role", "status");
    this.toast.innerHTML = '<span>Scroll ally hidden.</span><button type="button">Show it again</button>';
    this.toast.querySelector("button")!.addEventListener("click", () => this.setEnabled(true, true));
    shadow.append(this.styles, this.bar, this.toast);
  }

  /** (Re)connect to what is being scrolled: the page or the `for` element, along `axis`. */
  private setupScroller(): void {
    this.teardownScroller();
    const selector = this.getAttribute("for");
    const element = selector ? document.querySelector<HTMLElement>(selector) : null;
    if (selector && !element) return; // tick() tries again, in case the element appears later
    const scroller = createScroller(element, this.getAttribute("axis") === "x" ? "x" : "y");
    this.scroller = scroller;
    this.bar.dataset.scope = scroller.page ? "page" : "box";
    this.bar.dataset.axis = scroller.axis;
    this.off = this.hasAttribute("toggle") && storage.get(this.storageKey) === "off";
    if (!this.off) hideNativeScrollbar(scroller.root, true);

    const on = (target: EventTarget, type: string, fn: () => void) => {
      target.addEventListener(type, fn, { passive: true });
      this.scrollerCleanup.push(() => target.removeEventListener(type, fn));
    };
    on(scroller.target, "scroll", () => this.kick());
    if (!scroller.page) on(window, "scroll", () => this.positionBar());
    const resize = new ResizeObserver(() => this.contentResized());
    resize.observe(scroller.page ? document.body : scroller.root);
    if (!scroller.page && scroller.root.firstElementChild) resize.observe(scroller.root.firstElementChild);
    this.scrollerCleanup.push(() => resize.disconnect());

    // Pinch zoom magnifies fixed elements and moves them around: step aside until it's undone.
    const vv = window.visualViewport;
    if (scroller.page && vv) {
      const pinch = () => this.setData("pinched", String(vv.scale > 1.05));
      on(vv, "resize", pinch);
      on(vv, "scroll", pinch);
    }
    // Speed is measured per scroller, so swapping allies (e.g. entering a section) doesn't make it forget it's moving.
    this.tracker.reset(scroller.pos());
    this.load();
  }

  private teardownScroller(): void {
    if (this.scroller && !this.off) hideNativeScrollbar(this.scroller.root, false);
    this.scrollerCleanup.forEach((fn) => fn());
    this.scrollerCleanup = [];
    this.scroller = null;
  }

  private get storageKey(): string {
    return `scroally:${this.getAttribute("for") ?? "page"}`;
  }

  private load(): void {
    if (!this.connected || !this.scroller) return;
    const now = performance.now();
    this.sections = [...this.scroller.root.querySelectorAll<HTMLElement>("[data-scroally-ally]")];
    const id = this.sectionAlly ?? this.getAttribute("ally") ?? "rocket";
    const ally = (this.sectionAlly ? getAlly(this.sectionAlly) : this.direct) ?? getAlly(id);
    if (!ally) {
      console.warn(`Scroally: no ally "${id}". Import it (scroally/allies/${id}) or register it with registerAlly().`);
      return;
    }
    try {
      this.leader.load(ally, now);
    } catch (err) {
      console.error(err);
      return;
    }

    const companionId = this.getAttribute("companion");
    const companionAlly = companionId ? getAlly(companionId) : undefined;
    if (companionId && !companionAlly) console.warn(`Scroally: no ally "${companionId}" for the companion.`);
    if (companionAlly) {
      this.companion ??= new Rider(null, true);
      this.companion.el.setAttribute("aria-hidden", "true");
      try {
        this.companion.load(companionAlly, now);
        this.bar.insertBefore(this.companion.el, this.leader.el);
      } catch (err) {
        console.error(err);
        this.dropCompanion();
      }
    } else this.dropCompanion();

    const riders = this.riders();
    this.styles.textContent = [rigCss, ...riders.map((r) => cssFor(r.ally!, r.behavior!.chain))].join("\n");
    this.applyOptions();
    for (const r of riders) {
      r.setData("phase", "rest");
      r.show(r.director!.resting(now, this.edge));
    }
  }

  private dropCompanion(): void {
    this.companion?.destroy();
    this.companion = null;
  }

  private riders(): Rider[] {
    return this.companion ? [this.leader, this.companion] : [this.leader];
  }

  private applyOptions(): void {
    const motion = this.getAttribute("motion") ?? "auto";
    const reduce = motion === "reduce" || (motion === "auto" && !!this.reduceQuery?.matches);
    const side = this.getAttribute("side") ?? "auto";
    const rtl = getComputedStyle(this.scroller?.root ?? document.documentElement).direction === "rtl";
    const track = this.getAttribute("track");
    Object.assign(this.bar.dataset, {
      mode: this.mode,
      track: track !== null && track !== "false" ? "on" : "off",
      motion: reduce ? "reduce" : "full",
      side: side === "left" || (side === "auto" && rtl) ? "left" : "right",
      toggle: this.hasAttribute("toggle") ? "on" : "off",
      off: String(this.off),
      expanded: "false",
    });
    this.applyMood();
    this.expanded = false;
    this.layout();
  }

  /** `mood="auto"` follows the local time; "night" and "day" fix it. Night rests sooner and looks dimmer. */
  private applyMood(): void {
    const setting = this.getAttribute("mood");
    const mood = !setting ? "" : setting === "auto" ? (isNight(new Date().getHours()) ? "night" : "day") : setting;
    this.setData("mood", mood);
    for (const r of this.riders()) if (r.director) r.director.restScale = mood === "night" ? 0.5 : 1;
  }

  private get mode(): "expand" | "overlay" {
    return this.getAttribute("mode") === "overlay" ? "overlay" : "expand";
  }

  /** Listeners that don't depend on what is being scrolled. */
  private listen(): void {
    const on = (target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };
    const passive = { passive: true };
    this.reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    on(this.reduceQuery, "change", () => this.applyOptions());
    on(window, "resize", () => this.layout());

    on(document, "pointermove", (e: PointerEvent) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      this.riders().forEach((r) => r.updateEyes(this.pointer));
      if (e.pointerType === "mouse" && this.mode === "expand" && this.scroller) this.checkHover(e);
    }, passive);
    // Touch screens have no cursor: the eyes look at the last tap instead.
    on(document, "pointerdown", (e: PointerEvent) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      this.riders().forEach((r) => r.updateEyes(this.pointer));
    }, passive);
    on(document.documentElement, "pointerleave", () => (this.hovering = false));

    this.listenForDrag(on);

    // Clicking the empty track pages up or down (or left and right), like a native scrollbar.
    on(this.bar, "pointerdown", (e: PointerEvent) => {
      const path = e.composedPath();
      if (this.mode !== "expand" || !this.scroller || path.includes(this.leader.el) || path.some((n) => (n as Element).classList?.contains("sa-close"))) return;
      const r = this.bar.getBoundingClientRect();
      const at = this.y ? e.clientY - r.top : e.clientX - r.left;
      this.scroller.scrollBy((at < this.leader.pos ? -1 : 1) * this.scroller.view() * 0.9, this.bar.dataset.motion !== "reduce");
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

  private listenForDrag(on: (t: EventTarget, type: string, fn: (e: never) => void) => void): void {
    let start = 0;
    let startScroll = 0;
    const el = this.leader.el;
    on(el, "pointerdown", (e: PointerEvent) => {
      if (e.button || !this.scroller) return;
      this.dragging = true;
      start = this.y ? e.clientY : e.clientX;
      startScroll = this.scroller.pos();
      el.setPointerCapture(e.pointerId);
      this.setData("drag", "true");
      this.activity();
      e.preventDefault();
    });
    on(el, "pointermove", (e: PointerEvent) => {
      if (!this.dragging || !this.scroller) return;
      const charLen = this.y ? this.charH : this.charW;
      const perPx = Math.max(0, this.content - this.scroller.view()) / Math.max(1, this.trackLen - charLen);
      this.scroller.scrollTo(startScroll + ((this.y ? e.clientY : e.clientX) - start) * perPx);
    });
    const end = () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.setData("drag", "false");
      this.activity();
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(el, type, end);
  }

  private checkHover(e: PointerEvent): void {
    const r = this.scroller!.rect();
    const reach = this.expanded ? (this.y ? this.charW : this.charH) + 20 : 28;
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const fromEdge = !this.y ? r.bottom - e.clientY : this.bar.dataset.side === "left" ? e.clientX - r.left : r.right - e.clientX;
    this.hovering = inside && fromEdge <= reach;
    if (this.hovering) this.activity();
  }

  private activity(): void {
    this.lastActivity = performance.now();
    this.setData("still", "false");
    if (this.mode === "expand") this.setExpanded(true);
  }

  /** Turn the ally off (the native scrollbar comes back) or on again. */
  private setEnabled(on: boolean, byVisitor: boolean): void {
    if (on === !this.off || !this.scroller) return;
    this.off = !on;
    hideNativeScrollbar(this.scroller.root, on);
    this.setData("off", String(this.off));
    if (this.hasAttribute("toggle")) storage.set(this.storageKey, on ? null : "off");
    clearTimeout(this.toastTimer);
    this.toast.dataset.show = String(byVisitor && !on);
    if (byVisitor && !on) this.toastTimer = window.setTimeout(() => (this.toast.dataset.show = "false"), 6000);
    if (on) this.layout();
    this.dispatchEvent(new CustomEvent("scroally:toggle", { detail: { enabled: on } }));
  }

  /* ----------------------------------------------------------------- layout */

  private get y(): boolean {
    return this.scroller?.axis !== "x";
  }

  /** `inset-top` / `inset-bottom`: px, or a selector for a sticky or fixed bar to stay clear of. Page only. */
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
    const m = this.leader.behavior;
    if (!m || !this.scroller) return;
    const [vbW, vbH] = m.viewBox;
    const zoomFix = this.getAttribute("zoom") === "fixed" ? this.baseDPR / (window.devicePixelRatio || 1) : 1;
    const area = this.scroller.rect();
    const full = Math.min(
      window.innerWidth < 640 ? m.size.full * 0.78 : m.size.full,
      // Short tracks: the ally takes at most a quarter of their length.
      this.y ? ((area.height / 4) * vbW) / vbH : area.width / 4,
    );
    const compact = this.mode === "expand" && !this.expanded;
    this.charW = (compact ? m.size.compact : full) * zoomFix;
    this.charH = (this.charW * vbH) / vbW;

    const s = this.bar.style;
    s.setProperty("--cw", `${this.charW}px`);
    s.setProperty("--ch", `${this.charH}px`);
    s.setProperty("--rw", `${(compact ? 3 : 4) * zoomFix}px`);
    s.setProperty("--tw", `${(this.y ? this.charW : this.charH) + 8 * zoomFix}px`);
    this.setData("size", compact ? "compact" : "full");
    this.positionBar();
    this.content = this.scroller.content();
    this.place(this.scroller.pos());
    if (this.companion) this.startLoop();
  }

  /** Put the bar along the scroller's edge: page bars use CSS; scroll-box bars follow the box on screen. */
  private positionBar(): void {
    if (!this.scroller) return;
    const s = this.bar.style;
    if (this.scroller.page) {
      s.left = s.width = s.height = "";
      if (this.y) {
        s.top = `${this.inset("inset-top")}px`;
        s.bottom = `calc(${this.inset("inset-bottom")}px + env(safe-area-inset-bottom, 0px))`;
      } else s.top = s.bottom = "";
    } else {
      const r = this.scroller.rect();
      const tw = (this.y ? this.charW : this.charH) + 8;
      const left = !this.y ? r.left : this.bar.dataset.side === "left" ? r.left : r.right - tw;
      Object.assign(s, {
        left: `${left}px`,
        top: `${this.y ? r.top : r.bottom - tw}px`,
        width: `${this.y ? tw : r.width}px`,
        height: `${this.y ? r.height : tw}px`,
        bottom: "",
      });
    }
    this.trackLen = this.y ? this.bar.clientHeight : this.bar.clientWidth;
  }

  private place(pos: number): void {
    const view = this.scroller!.view();
    const max = Math.max(0, this.content - view);
    const p = max ? Math.min(1, Math.max(0, pos / max)) : 0;
    const charLen = this.y ? this.charH : this.charW;
    this.thumbLen = Math.min(this.trackLen, Math.max(24, (this.trackLen * view) / Math.max(this.content, view)));
    const thumbStart = p * (this.trackLen - this.thumbLen);
    this.thumb.style.width = this.y ? "" : `${this.thumbLen}px`;
    this.thumb.style.height = this.y ? `${this.thumbLen}px` : "";
    this.thumb.style.transform = this.shift(thumbStart);
    this.placeRider(this.leader, p * Math.max(0, this.trackLen - charLen));
    this.bar.style.setProperty("--close-at", `${(this.leader.pos + charLen / 2 - 11).toFixed(1)}px`);

    this.edge = !max || !this.y ? null : p <= 0.001 ? "top" : p >= 0.999 ? "bottom" : null;
    const near = !max || !this.y ? "" : p > 1 - NEAR_EDGE ? "bottom" : p < NEAR_EDGE ? "top" : "";
    this.riders().forEach((r) => r.setData("edge", near));
    this.setData("overflow", String(max > 0));
    this.checkEnd(p, max, view);
  }

  /** Move an ally along the track. `--pos` lets CSS reach back to the track's start (e.g. a spider's thread). */
  private placeRider(r: Rider, pos: number, across = 0): void {
    r.pos = pos;
    r.el.style.transform = this.shift(pos, across);
    r.el.style.setProperty("--pos", `${pos.toFixed(1)}px`);
  }

  private shift(along: number, across = 0): string {
    const [x, y] = this.y ? [across, along] : [along, across];
    return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** Reaching the end fires `scroally:end` once, and celebrates if `celebrate` is set. Scrolling back re-arms it. */
  private checkEnd(p: number, max: number, view: number): void {
    if (p < 0.8) this.celebrateArmed = max > view * 0.5;
    if (p < 0.999 || !this.celebrateArmed) return;
    this.celebrateArmed = false;
    if (this.hasAttribute("celebrate")) this.leader.flash("celebrate", 1300);
    this.dispatchEvent(new CustomEvent("scroally:end"));
  }

  /** The content grew or shrank (lazy images, infinite feeds): glide to the new spot instead of jumping. */
  private contentResized(): void {
    if (!this.scroller) return;
    this.positionBar();
    const content = this.scroller.content();
    if (Math.abs(content - this.content) < 1) return;
    this.content = content;
    this.sections = [...this.scroller.root.querySelectorAll<HTMLElement>("[data-scroally-ally]")];
    if (!this.running) {
      this.setData("easing", "true");
      clearTimeout(this.easeTimer);
      this.easeTimer = window.setTimeout(() => this.setData("easing", "false"), 350);
    }
    this.place(this.scroller.pos());
  }

  private setExpanded(expand: boolean): void {
    expand &&= this.mode === "expand";
    if (expand === this.expanded) return;
    this.expanded = expand;
    this.setData("expanded", String(expand));
    this.layout();
  }

  /* ----------------------------------------------------------- motion loop */

  private kick(): void {
    if (this.off) return;
    this.activity();
    this.setData("easing", "false");
    this.startLoop();
  }

  private startLoop(): void {
    if (this.running || this.off) return;
    this.running = true;
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  private frame(t: number): void {
    const lead = this.leader.director;
    if (!this.running || !lead || !this.scroller) return;
    const dt = Math.max(1, t - this.lastFrame);
    this.lastFrame = t;
    const pos = this.scroller.pos();
    const s = this.tracker.sample(pos, t, this.scroller.view());
    this.place(pos);
    if (s.warp && t > this.warpUntil) {
      this.warpUntil = t + 800;
      this.riders().forEach((r) => r.flash("jump", 450));
    }

    const heading = s.dir === "up" ? "start" : "end";
    for (const r of this.riders()) {
      const d = r.director!;
      // Horizontal tracks always use the "up" slot: the ally turns to travel along the track.
      if (s.moving) r.show(d.moving(this.y ? s.dir : "up", s.speed, t));
      else if (t - d.lastMove > 150) r.show(d.resting(t, this.edge));
      r.setData("phase", d.phase);
      if (s.moving) r.setData("heading", heading);
    }
    if (this.sections.length && t - this.lastSectionCheck > 150) {
      this.lastSectionCheck = t;
      this.checkSection();
    }
    const following = this.follow(dt, s.moving ? heading : null);

    const settled = Math.abs(s.v) < 1 && t - lead.lastMove > 200 && t >= lead.wakeUntil && !following;
    if (settled && !this.dragging) {
      this.running = false;
      this.tracker.pause();
      return;
    }
    requestAnimationFrame((next) => this.frame(next));
  }

  /** The companion trails behind the leader while moving and sits beside it at rest. True while it is still catching up. */
  private follow(dt: number, heading: "start" | "end" | null): boolean {
    const c = this.companion;
    if (!c) return false;
    const charLen = this.y ? this.charH : this.charW;
    const own = charLen * 0.75;
    const lead = this.leader.pos;
    const target = heading === "end" ? lead - charLen * 0.9 : heading === "start" ? lead + charLen * 0.9 : lead + charLen * 0.45;
    const clamped = Math.min(this.trackLen - own, Math.max(0, target));
    const inward = this.y ? (this.bar.dataset.side === "left" ? 1 : -1) * this.charW * 0.55 : -this.charH * 0.45;
    this.placeRider(c, c.pos + (clamped - c.pos) * (1 - Math.exp(-dt / 180)), inward);
    return Math.abs(clamped - c.pos) > 0.5;
  }

  /** Inside a `data-scroally-ally` section, that ally takes over; outside, the usual one comes back. */
  private checkSection(): void {
    const r = this.scroller!.rect();
    const mid = this.y ? (r.top + r.bottom) / 2 : (r.left + r.right) / 2;
    const inView = this.sections.find((el) => {
      const b = el.getBoundingClientRect();
      return this.y ? b.top <= mid && b.bottom >= mid : b.left <= mid && b.right >= mid;
    });
    const wanted = inView?.dataset.scroallyAlly;
    const id = wanted && getAlly(wanted) ? wanted : null;
    if (id === this.sectionAlly) return;
    this.sectionAlly = id;
    this.load();
  }

  /** Runs every 200 ms: rest timeline, collapsing, mood, and pausing loops after a long rest. */
  private tick(): void {
    if (document.hidden) return;
    if (!this.scroller) {
      if (this.getAttribute("for")) this.setupScroller();
      return;
    }
    const lead = this.leader.director;
    if (!lead || this.off) return;
    const now = performance.now();
    if (!this.running) for (const r of this.riders()) r.show(r.director!.resting(now, this.edge));
    if (this.companion && !this.running && this.follow(200, null)) this.startLoop();
    if (this.expanded && !this.hovering && !this.dragging && now - this.lastActivity > COLLAPSE_AFTER_MS) this.setExpanded(false);
    if (this.getAttribute("mood") === "auto") this.applyMood();

    const steps = lead.ally.resting;
    const lastStepFor = now - lead.lastMove - steps[steps.length - 1].after * lead.restScale;
    this.setData("still", String(lead.phase === "rest" && lead.step === steps.length - 1 && lastStepFor > STILL_AFTER_MS));
  }

  /** Set a data attribute on the bar only when it changes, so the browser doesn't recheck styles for nothing. */
  private setData(key: string, value: string): void {
    if (this.bar.dataset[key] !== value) this.bar.dataset[key] = value;
  }
}
