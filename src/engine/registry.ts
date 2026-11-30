import type { Ally, Category, Override, ResolvedAlly } from "../types";
import { resolveAlly as resolve, resolveCategory } from "./resolve";
import { checkAlly as check, type AllyCheck } from "./svg";

const categories = new Map<string, { def: Category; css: string }>();
const customizations = new Map<string, { patch: Override; css: string }[]>();
const allies = new Map<string, Ally>();
const listeners = new Set<() => void>();

const changed = () => listeners.forEach((fn) => fn());
const patchesFor = (id: string) => (customizations.get(id) ?? []).map((c) => c.patch);

/**
 * Add a category: shared behavior (JSON) plus its animations (CSS written against part names).
 * To build on an existing category, set `extends` and include only what changes.
 */
export function defineCategory(def: Category, css = ""): void {
  if (!def.id) throw new Error("Scroally: a category needs an id");
  if (categories.has(def.id)) {
    throw new Error(`Scroally: category "${def.id}" already exists. Use customizeCategory() to change it for this site, or choose another id.`);
  }
  categories.set(def.id, { def, css });
  changed();
}

/**
 * Change a category for this site only. Every ally on the page that uses it, directly or
 * through `extends`, picks up the change. The built-in definition is not modified.
 */
export function customizeCategory(id: string, patch: Override, css = ""): void {
  if (!categories.has(id)) throw new Error(`Scroally: unknown category "${id}"`);
  customizations.set(id, [...(customizations.get(id) ?? []), { patch, css }]);
  changed();
}

/** Undo this site's customizations of a category. */
export function resetCategory(id: string): void {
  if (customizations.delete(id)) changed();
}

/**
 * Add an ally so `<scro-ally ally="id">` can use it. Problems with the art are reported in the
 * console and returned, but don't stop registration, so you can see the ally while fixing them.
 */
export function registerAlly(ally: Ally): AllyCheck {
  if (!ally.file?.id) throw new Error("Scroally: an ally needs file.id");
  const result = checkAlly(ally);
  result.problems.forEach((p) => console.warn(`Scroally: ${p}`));
  allies.set(ally.file.id, ally);
  changed();
  return result;
}

/** Check an ally against its category without registering it. */
export function checkAlly(ally: Ally): AllyCheck {
  if (!categories.has(ally.file.extends)) {
    return { problems: [`${ally.file.name || ally.file.id}: unknown category "${ally.file.extends}".`], notes: [] };
  }
  return check(ally, resolveCategory(ally.file.extends, getCategory, patchesFor));
}

export const getCategory = (id: string): Category | undefined => categories.get(id)?.def;
export const getAlly = (id: string): Ally | undefined => allies.get(id);
export const listCategories = (): string[] => [...categories.keys()];
export const listAllies = (): string[] => [...allies.keys()];

/** An ally's behavior after its category chain, this site's customizations and its own override. */
export function resolveAlly(ally: Ally): ResolvedAlly {
  return resolve(ally.file, getCategory, patchesFor);
}

/** All CSS an ally needs: its category chain (base first) with customizations, then its own colors. */
export function cssFor(ally: Ally, chain: string[]): string {
  const css = chain.flatMap((id) => [categories.get(id)?.css ?? "", ...(customizations.get(id) ?? []).map((c) => c.css)]);
  return [...css, ally.css ?? ""].join("\n");
}

/** @internal Lets elements refresh when categories or allies change. Returns an unsubscribe function. */
export function onRegistryChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
