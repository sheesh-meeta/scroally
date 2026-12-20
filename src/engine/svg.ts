import type { Ally, ResolvedCategory } from "../types";

/** Part or view names written as ids by design tools, e.g. Figma's "p-wing-l_2" for a second layer named p-wing-l. */
const NAMED = /^((?:p|view)-[a-z-]*[a-z])(?:[_-]\d+)?$/;

/** Part names used in an SVG, from class names and from ids (layer names in Figma, Illustrator, Inkscape). */
export function partsInSvg(svg: string): Set<string> {
  const found = new Set<string>();
  for (const [, attr, value] of svg.matchAll(/\b(class|id)\s*=\s*["']([^"']*)["']/g)) {
    const names = attr === "class" ? value.split(/\s+/) : [value];
    for (const name of names) {
      const m = NAMED.exec(name);
      if (m) found.add(m[1]);
    }
  }
  return found;
}

export interface AllyCheck {
  /** Problems that stop the ally from working as designed. */
  problems: string[];
  /** Things that work but may not look as intended. */
  notes: string[];
}

/** Check an ally's art and file against its category, in plain language. */
export function checkAlly(ally: Ally, category: ResolvedCategory): AllyCheck {
  const problems: string[] = [];
  const notes: string[] = [];
  const name = ally.file.name || ally.file.id;
  const art = ally.file.art ?? {};
  const format = art.format ?? "svg";

  if (format !== "svg") {
    if (!art.src && !art.data) problems.push(`${name}: ${format} art needs "src" (a URL) or, for Lottie, "data".`);
    const names = format === "lottie" ? Object.keys(art.segments ?? {}).map((k) => k.split(":")[0]) : null;
    if (names) {
      const missing = Object.keys(category.library).filter((play) => !names.includes(play));
      if (missing.length) notes.push(`${name}: no Lottie segment for ${missing.join(", ")}; those moments keep the previous animation.`);
    }
    return { problems, notes };
  }

  const svg = ally.svg?.trim() ?? "";
  if (!svg) return { problems: [`${name}: there is no art yet. Paste or load an SVG.`], notes };
  if (!/<svg[\s>]/i.test(svg)) return { problems: [`${name}: the art is not an SVG. It should start with <svg.`], notes };
  const parts = partsInSvg(svg);
  for (const part of category.parts?.required ?? []) {
    if (!parts.has(`p-${part}`)) problems.push(`${name}: the art has no part named "p-${part}", which the "${category.id}" category needs.`);
  }
  if (category.views.length > 1) {
    for (const view of category.views) {
      if (!parts.has(`view-${view}`)) problems.push(`${name}: the art has no "view-${view}" group. The "${category.id}" category shows ${category.views.join(" and ")} views.`);
    }
  }
  for (const wrap of ["p-root", "p-tilt", "p-move"]) {
    if (!parts.has(wrap)) notes.push(`${name}: no "${wrap}" group, so whole-body movements won't play.`);
  }
  const optional = (category.parts?.optional ?? []).filter((p) => !parts.has(`p-${p}`));
  if (optional.length) notes.push(`${name}: optional parts not in the art (fine to skip): ${optional.map((p) => `p-${p}`).join(", ")}.`);
  return { problems, notes };
}

/**
 * Parse SVG text for display: drop anything that could run code, and give elements
 * whose id is a part or view name the matching class, so art from design tools works unchanged.
 */
export function prepareSvg(svg: string): SVGSVGElement {
  // Many hand-written SVGs leave out the namespace; without it nothing would be drawn.
  const withNs = /<svg[^>]*\sxmlns=/i.test(svg) ? svg : svg.replace(/<svg(?=[\s>])/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const doc = new DOMParser().parseFromString(withNs, "image/svg+xml");
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
    throw new Error("Scroally: the ally's art is not valid SVG");
  }
  doc.querySelectorAll("script, foreignObject, iframe, object, embed").forEach((el) => el.remove());
  for (const el of [root, ...root.querySelectorAll("*")]) {
    for (const attr of [...el.attributes]) {
      const value = attr.value.trim().toLowerCase();
      const isLink = attr.name === "href" || attr.name === "xlink:href";
      const safeLink = value.startsWith("#") || value.startsWith("data:image/");
      if (attr.name.startsWith("on") || (isLink && !safeLink)) el.removeAttribute(attr.name);
    }
    const m = el.id ? NAMED.exec(el.id) : null;
    if (m) el.classList.add(m[1], ...(m[1].startsWith("view-") ? ["view"] : []));
  }
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("focusable", "false");
  return document.importNode(root, true) as unknown as SVGSVGElement;
}
