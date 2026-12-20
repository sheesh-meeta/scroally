/** Direction of scrolling. */
export type Direction = "up" | "down";
/** Speed band. "fast" starts above 1.8 window heights per second and ends below 1.2. */
export type Speed = "slow" | "fast";
/** The very top or bottom of the page. */
export type Edge = "top" | "bottom";

/** One thing an ally can do: an animation name plus how to show it. */
export interface Entry {
  /** Animation name. The category's CSS defines what it looks like. */
  play: string;
  /** Which side of the art to show, such as "front" or "back". Defaults to the category's first view. */
  view?: string;
  /** "follow" makes the eyes track the cursor (or the last tap) while this plays. */
  eyes?: "follow" | "off";
  /** Short name. Filled in from the category's library when missing. */
  label?: string;
  /** One-sentence description. Filled in from the category's library when missing. */
  about?: string;
  /** Relative chance when this entry is one of several in a `pick`. Defaults to 1. */
  weight?: number;
}

/** One step of the rest timeline, which starts when the reader stops scrolling. */
export interface RestStep extends Partial<Entry> {
  /** Milliseconds after the reader stops. The first step is always 0. */
  after: number;
  /** Choose one of these at random (by weight) instead of a single `play`. */
  pick?: Entry[];
  /** With `pick`: choose again every this many milliseconds. */
  every?: number;
}

/** A short animation before moving again, after a long enough rest. */
export interface Wake extends Entry {
  /** Plays only if the rest reached this step (0-based). */
  fromStep: number;
  /** How long it plays. */
  ms: number;
}

/** What to do when resting at the very top or bottom of the page. */
export interface EdgeRest extends Entry {
  /** How many of the first rest steps this replaces. Defaults to 1. */
  replaces?: number;
}

export type Moving = Partial<Record<Direction, Partial<Record<Speed, Entry>>>>;

export interface Eyes {
  /** How far the pupils move, in art units. */
  range: number;
  /** Where the eyes sit in each view, as [x, y] fractions of the art box. */
  anchor: Record<string, [number, number]>;
}

/** Shared behavior for a family of allies (birds, rockets, …). */
export interface Category {
  schema?: "scroally.category/1";
  id: string;
  /** Build on another category and change only what differs. */
  extends?: string;
  about?: string;
  /** Part names the art uses, as `p-<name>` classes (or ids). */
  parts?: { required?: string[]; optional?: string[] };
  views?: string[];
  eyes?: Eyes;
  moving?: Moving;
  resting?: RestStep[];
  wake?: Wake;
  edges?: Partial<Record<Edge, EdgeRest>>;
  /** Label and description for every animation the category's CSS defines. */
  library?: Record<string, [label: string, about: string]>;
}

/**
 * Changes on top of a category. Objects merge, arrays are replaced, and an object
 * keyed by index (`{ "1": {...} }`) changes one item of an array.
 */
export type Override = { [key: string]: unknown };

/** The file an ally's author writes. */
export interface AllyFile {
  schema: "scroally.ally/1";
  id: string;
  name: string;
  /** The category this ally builds on. */
  extends: string;
  version?: string;
  author?: string;
  license?: string;
  art?: Art;
  /** Width in CSS pixels: full size, and the small size used before it expands. */
  size?: { full?: number; compact?: number };
  override?: Override;
}

/**
 * Where an ally's art comes from. SVG is built in; "lottie" and "rive" work after
 * calling useLottie() or useRive() from "scroally/lottie" and "scroally/rive".
 */
export interface Art {
  format?: "svg" | "lottie" | "rive" | (string & {});
  /** Source file name, for reference. */
  file?: string;
  /** Size of the art. Default [64, 100]. */
  viewBox?: [number, number];
  /** Lottie or Rive: URL of the animation file. */
  src?: string;
  /** Lottie: the animation JSON itself, instead of `src`. */
  data?: unknown;
  /** Lottie: frames for each animation name, as [first, last]. Use "name:view" for a view-specific segment. */
  segments?: Record<string, [number, number]>;
  /** Rive: the state machine whose inputs are named after the animations. Without it, Rive plays animations by name. */
  stateMachine?: string;
}

/** A complete ally: its file, its art (SVG text for SVG allies), and optional CSS for its colors. */
export interface Ally {
  file: AllyFile;
  svg?: string;
  css?: string;
}

/** A category after following `extends` and applying site customizations. */
export interface ResolvedCategory {
  id: string;
  chain: string[];
  about?: string;
  parts?: Category["parts"];
  views: string[];
  eyes?: Eyes;
  moving: Moving;
  resting: RestStep[];
  wake?: Wake;
  edges?: Category["edges"];
  library: Record<string, [string, string]>;
}

/** Everything the engine needs to run an ally. */
export interface ResolvedAlly extends ResolvedCategory {
  allyId: string;
  name: string;
  category: string;
  viewBox: [number, number];
  size: { full: number; compact: number };
}
