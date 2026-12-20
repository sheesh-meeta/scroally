export type Axis = "x" | "y";

/** The thing being scrolled: the page, or one scrolling element, along one axis. */
export interface Scroller {
  readonly page: boolean;
  readonly axis: Axis;
  /** Where scroll events fire. */
  readonly target: EventTarget;
  /** The scrolling element (the <html> element for the page). */
  readonly root: HTMLElement;
  /** Scroll position along the axis. */
  pos(): number;
  /** Visible length along the axis. */
  view(): number;
  /** Full scrollable length along the axis. */
  content(): number;
  scrollTo(pos: number, smooth?: boolean): void;
  scrollBy(delta: number, smooth?: boolean): void;
  /** The visible area on screen. */
  rect(): { left: number; top: number; right: number; bottom: number; width: number; height: number };
}

export function createScroller(el: HTMLElement | null, axis: Axis): Scroller {
  const page = !el;
  const root = el ?? document.documentElement;
  const y = axis === "y";
  const scrollable = page ? window : root;
  const options = (value: number, smooth?: boolean): ScrollToOptions => ({ [y ? "top" : "left"]: value, behavior: smooth ? "smooth" : "auto" });
  return {
    page,
    axis,
    target: scrollable,
    root,
    pos: () => (page ? (y ? window.scrollY : window.scrollX) : y ? root.scrollTop : root.scrollLeft),
    view: () => (page ? (y ? window.innerHeight : window.innerWidth) : y ? root.clientHeight : root.clientWidth),
    content: () => (y ? root.scrollHeight : root.scrollWidth),
    scrollTo: (value, smooth) => scrollable.scrollTo(options(value, smooth)),
    scrollBy: (delta, smooth) => scrollable.scrollBy(options(delta, smooth)),
    rect: () => (page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight } : root.getBoundingClientRect()),
  };
}

/* An element's own scrollbar is hidden while at least one <scro-ally> uses it. */
const hiding = new Map<Element, number>();
let style: HTMLStyleElement | null = null;

export function hideNativeScrollbar(el: Element, hide: boolean): void {
  const count = Math.max(0, (hiding.get(el) ?? 0) + (hide ? 1 : -1));
  if (count) hiding.set(el, count);
  else hiding.delete(el);
  el.toggleAttribute("data-scroally-hidden", count > 0);

  if (hiding.size && !style) {
    style = document.createElement("style");
    style.textContent =
      "@media screen and (not (forced-colors: active)) {" +
      " [data-scroally-hidden] { scrollbar-width: none; } [data-scroally-hidden]::-webkit-scrollbar { display: none; } }";
    document.head.append(style);
  } else if (!hiding.size && style) {
    style.remove();
    style = null;
  }
}
