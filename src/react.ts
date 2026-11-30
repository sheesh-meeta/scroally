/**
 * React wrapper for <scro-ally>. React 19 can use <scro-ally> directly; this wrapper also
 * works with React 18 and gives typed props.
 *
 *   import "scroally";
 *   import { Scroally } from "scroally/react";
 *   <Scroally ally="bird" insetTop="#header" onChange={(c) => console.log(c.label)} />
 */
import { createElement, useEffect, useRef } from "react";
import type { ScroallyChange, ScroallyElement } from "./element";

export interface ScroallyProps {
  ally?: string;
  mode?: "expand" | "overlay";
  track?: boolean;
  zoom?: "scale" | "fixed";
  motion?: "auto" | "reduce" | "full";
  side?: "auto" | "left" | "right";
  insetTop?: number | string;
  insetBottom?: number | string;
  onChange?: (change: ScroallyChange) => void;
}

export function Scroally({ ally, mode, track, zoom, motion, side, insetTop, insetBottom, onChange }: ScroallyProps) {
  const ref = useRef<ScroallyElement>(null);
  const handler = useRef(onChange);
  handler.current = onChange;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const listen = (e: Event) => handler.current?.((e as CustomEvent<ScroallyChange>).detail);
    el.addEventListener("scroally:change", listen);
    return () => el.removeEventListener("scroally:change", listen);
  }, []);

  return createElement("scro-ally", {
    ref,
    ally,
    mode,
    track: track ? "" : undefined,
    zoom,
    motion,
    side,
    "inset-top": insetTop,
    "inset-bottom": insetBottom,
  });
}
