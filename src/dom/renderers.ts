import type { Ally, Entry, ResolvedAlly } from "../types";
import { prepareSvg } from "../engine/svg";

/** What a renderer draws into. */
export interface RenderTarget {
  /** Empty container sized to the ally. */
  el: HTMLElement;
  ally: Ally;
  behavior: ResolvedAlly;
}

/** One ally's art on screen. */
export interface RenderInstance {
  /** Show an animation, in a view (side) of the art. */
  play(entry: Entry, view: string): void;
  /** Point the eyes, in art units. Optional. */
  look?(x: number, y: number): void;
  /** Free resources when the ally is replaced. */
  destroy?(): void;
}

/** Draws one art format. */
export type Renderer = (target: RenderTarget) => RenderInstance;

const renderers = new Map<string, Renderer>();

/** Teach Scroally a new art format, e.g. registerRenderer("lottie", ...). */
export function registerRenderer(format: string, renderer: Renderer): void {
  renderers.set(format, renderer);
}

export const getRenderer = (format: string): Renderer | undefined => renderers.get(format);

/** SVG art: animated by the category's CSS through part names. */
registerRenderer("svg", ({ el, ally }) => {
  if (!ally.svg) throw new Error(`Scroally: ally "${ally.file.id}" has no SVG art`);
  el.replaceChildren(prepareSvg(ally.svg));
  return {
    play(_entry, view) {
      el.querySelectorAll(".view").forEach((g) => g.classList.toggle("view-on", g.classList.contains(`view-${view}`)));
    },
    look(x, y) {
      el.style.setProperty("--ex", x.toFixed(2));
      el.style.setProperty("--ey", y.toFixed(2));
    },
  };
});
