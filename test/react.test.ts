// @vitest-environment jsdom
import { createElement, createRef } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { Scroally } from "../src/react";
import type { ScroallyElement } from "../src/element";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function render(props: Parameters<typeof Scroally>[0]) {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(createElement(Scroally, props)));
  return { el: container.querySelector("scro-ally")!, root };
}

describe("React wrapper", () => {
  it("turns props into attributes", () => {
    const { el } = render({ ally: "bird", for: "#chat", axis: "x", toggle: true, celebrate: false, insetTop: "#bar", mood: "auto" });
    expect(el.getAttribute("ally")).toBe("bird");
    expect(el.getAttribute("for")).toBe("#chat");
    expect(el.getAttribute("axis")).toBe("x");
    expect(el.getAttribute("toggle")).toBe("");
    expect(el.hasAttribute("celebrate")).toBe(false);
    expect(el.getAttribute("inset-top")).toBe("#bar");
    expect(el.getAttribute("mood")).toBe("auto");
  });

  it("calls the latest handlers for each event", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const onEnd = vi.fn();
    const onToggle = vi.fn();
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => root.render(createElement(Scroally, { onChange: first })));
    act(() => root.render(createElement(Scroally, { onChange: latest, onEnd, onToggle })));
    const el = container.querySelector("scro-ally")!;
    el.dispatchEvent(new CustomEvent("scroally:change", { detail: { play: "dive" } }));
    el.dispatchEvent(new CustomEvent("scroally:end"));
    el.dispatchEvent(new CustomEvent("scroally:toggle", { detail: { enabled: false } }));
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith({ play: "dive" });
    expect(onEnd).toHaveBeenCalled();
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it("forwards a ref to the element", () => {
    const ref = createRef<ScroallyElement>();
    const container = document.createElement("div");
    act(() => createRoot(container).render(createElement(Scroally, { ref })));
    expect(ref.current).toBe(container.querySelector("scro-ally"));
  });
});
