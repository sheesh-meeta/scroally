/**
 * React wrapper for <scro-ally>, with typed props. Works with React 18 and 19.
 *
 *   import "scroally";
 *   import { Scroally } from "scroally/react";
 *   <Scroally ally="bird" insetTop="#header" onChange={(c) => console.log(c.label)} />
 *
 * Pass a ref to reach the element itself, e.g. ref.current.preview("dive") or ref.current.enabled = false.
 */
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { ScroallyChange, ScroallyElement } from "./element";

export interface ScroallyProps {
  ally?: string;
  companion?: string;
  /** Selector of a scrolling element; leave out for the page. */
  for?: string;
  axis?: "y" | "x";
  mode?: "expand" | "overlay";
  toggle?: boolean;
  celebrate?: boolean;
  mood?: "auto" | "night" | "day";
  track?: boolean;
  zoom?: "scale" | "fixed";
  motion?: "auto" | "reduce" | "full";
  side?: "auto" | "left" | "right";
  insetTop?: number | string;
  insetBottom?: number | string;
  /** The ally started a new animation. */
  onChange?: (change: ScroallyChange) => void;
  /** The reader reached the end. */
  onEnd?: () => void;
  /** The visitor hid or showed the ally with the `toggle` button. */
  onToggle?: (enabled: boolean) => void;
}

type Handlers = Pick<ScroallyProps, "onChange" | "onEnd" | "onToggle">;

/** Boolean attributes: present when true, absent otherwise. */
const flag = (on?: boolean) => (on ? "" : undefined);

export const Scroally = forwardRef<ScroallyElement, ScroallyProps>(function Scroally(props, ref) {
  const { onChange, onEnd, onToggle, insetTop, insetBottom, track, toggle, celebrate, ...attributes } = props;
  const element = useRef<ScroallyElement>(null);
  const handlers = useRef<Handlers>({});
  useImperativeHandle(ref, () => element.current!, []);

  // Keep the latest handlers without re-adding listeners on every render.
  useEffect(() => {
    handlers.current = { onChange, onEnd, onToggle };
  });

  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const listeners: [string, (e: Event) => void][] = [
      ["scroally:change", (e) => handlers.current.onChange?.((e as CustomEvent<ScroallyChange>).detail)],
      ["scroally:end", () => handlers.current.onEnd?.()],
      ["scroally:toggle", (e) => handlers.current.onToggle?.((e as CustomEvent<{ enabled: boolean }>).detail.enabled)],
    ];
    listeners.forEach(([type, fn]) => el.addEventListener(type, fn));
    return () => listeners.forEach(([type, fn]) => el.removeEventListener(type, fn));
  }, []);

  return createElement("scro-ally", {
    ref: element,
    ...attributes,
    track: flag(track),
    toggle: flag(toggle),
    celebrate: flag(celebrate),
    "inset-top": insetTop,
    "inset-bottom": insetBottom,
  });
});
