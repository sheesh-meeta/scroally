// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { partsInSvg, prepareSvg } from "../src/engine/svg";

describe("partsInSvg", () => {
  it("finds part names in classes and in design-tool layer ids", () => {
    const svg = `<svg><g class="p-root shape"><g id="p-wing-l"/><g id="p-wing-l_2"/><g id="view-front-3"/><g id="Layer_1"/></g></svg>`;
    expect([...partsInSvg(svg)].sort()).toEqual(["p-root", "p-wing-l", "view-front"]);
  });
});

describe("prepareSvg", () => {
  it("removes anything that could run code", () => {
    const svg = prepareSvg(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script>
      <a href="javascript:alert(1)"><circle onclick="x()" r="2"/></a><use href="#ok"/><foreignObject/></svg>`);
    const html = svg.outerHTML;
    expect(html).not.toMatch(/script|onload|onclick|javascript|foreignObject/i);
    expect(html).toContain('href="#ok"');
  });

  it("turns layer ids into part classes", () => {
    const svg = prepareSvg(`<svg xmlns="http://www.w3.org/2000/svg"><g id="view-back"/><path id="p-wing-r_2"/></svg>`);
    expect(svg.querySelector("#view-back")!.getAttribute("class")).toBe("view-back view");
    expect(svg.querySelector("#p-wing-r_2")!.getAttribute("class")).toBe("p-wing-r");
  });

  it("adds the SVG namespace when the art leaves it out", () => {
    const svg = prepareSvg(`<svg viewBox="0 0 10 10"><circle r="2"/></svg>`);
    expect(svg.querySelector("circle")!.namespaceURI).toBe("http://www.w3.org/2000/svg");
  });

  it("rejects text that is not SVG", () => {
    expect(() => prepareSvg("<div>hi</div>")).toThrow(/not valid SVG/);
  });
});

describe("checkAlly messages", () => {
  it("gives one clear message for missing or non-SVG art", async () => {
    const { checkAlly } = await import("../src/engine/svg");
    const { resolveCategory } = await import("../src/engine/resolve");
    const { lookup } = await import("./helpers");
    const cat = resolveCategory("winged", lookup);
    const ally = (svg: string) => ({ file: { schema: "scroally.ally/1" as const, id: "x", name: "X", extends: "winged" }, svg });
    expect(checkAlly(ally(""), cat).problems).toEqual(["X: there is no art yet. Paste or load an SVG."]);
    expect(checkAlly(ally("<div>hi</div>"), cat).problems).toHaveLength(1);
  });
});
