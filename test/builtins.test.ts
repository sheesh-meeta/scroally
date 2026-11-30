import { describe, expect, it } from "vitest";
import { allEntries, resolveCategory } from "../src/engine/resolve";
import { checkAlly } from "../src/engine/svg";
import { allyFile, allyIds, allySvg, categoryCss, categoryIds, lookup, resolved } from "./helpers";

describe.each(categoryIds)("category %s", (id) => {
  const css = categoryCss(id);
  const cat = resolveCategory(id, lookup);

  it("defines CSS for every animation in its library", () => {
    const missing = Object.keys(cat.library).filter((play) => !css.includes(`[data-anim="${play}"]`));
    expect(missing).toEqual([]);
  });

  it("only plays animations from its library", () => {
    const plays = allEntries({ ...cat, allyId: "", name: "", category: id, viewBox: [64, 100], size: { full: 44, compact: 16 } }).map((e) => e.play);
    expect(plays.filter((p) => !cat.library[p])).toEqual([]);
  });
});

describe.each(allyIds)("ally %s", (id) => {
  it("has art with every part and view its category needs", () => {
    const file = allyFile(id);
    expect(file.schema).toBe("scroally.ally/1");
    expect(checkAlly({ file, svg: allySvg(id) }, resolveCategory(file.extends, lookup)).problems).toEqual([]);
  });

  it("labels everything it plays", () => {
    expect(allEntries(resolved(id)).filter((e) => !e.label)).toEqual([]);
  });
});
