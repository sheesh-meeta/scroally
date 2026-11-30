import type { AllyFile, Category, Entry, Override, ResolvedAlly, ResolvedCategory } from "../types";

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const clone = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

/**
 * Apply `patch` onto `base` in place and return it.
 * Objects merge, arrays are replaced, and an object keyed by index changes one array item.
 */
export function merge<T extends object>(base: T, patch: Override): T {
  const b = base as Record<string, unknown>;
  for (const key of Object.keys(patch)) {
    const p = patch[key];
    const cur = b[key];
    if (Array.isArray(cur) && isObj(p)) {
      for (const idx of Object.keys(p)) {
        const i = Number(idx);
        if (!Number.isInteger(i) || i < 0) throw new Error(`Scroally: to change one item of "${key}", use its number as the key (got "${idx}")`);
        cur[i] = isObj(cur[i]) && isObj(p[idx]) ? merge(cur[i] as object, p[idx] as Override) : clone(p[idx]);
      }
    } else if (isObj(cur) && isObj(p)) {
      merge(cur, p);
    } else {
      b[key] = clone(p);
    }
  }
  return base;
}

export type CategoryLookup = (id: string) => Category | undefined;
export type PatchLookup = (id: string) => Override[];

/** Follow `extends` (base first) and apply this site's customizations of each category in the chain. */
export function resolveCategory(id: string, getCategory: CategoryLookup, getPatches: PatchLookup = () => []): ResolvedCategory {
  const chain: string[] = [];
  for (let cur: string | undefined = id; cur; cur = getCategory(cur)?.extends) {
    if (chain.includes(cur)) throw new Error(`Scroally: categories extend each other in a loop: ${[cur, ...chain].join(" → ")}`);
    if (!getCategory(cur)) throw new Error(`Scroally: unknown category "${cur}"`);
    chain.unshift(cur);
  }

  const out = {} as ResolvedCategory;
  for (const catId of chain) {
    const { schema: _schema, extends: _extends, ...def } = clone(getCategory(catId)!);
    merge(out, def);
    for (const patch of getPatches(catId)) merge(out, patch);
  }

  if (!out.resting?.length) throw new Error(`Scroally: category "${id}" needs at least one resting step`);
  out.resting.sort((a, b) => a.after - b.after);
  out.resting[0].after = 0;
  return Object.assign(out, {
    id,
    chain,
    views: out.views?.length ? out.views : ["side"],
    moving: out.moving ?? {},
    library: out.library ?? {},
  });
}

/** Fill missing labels and descriptions from the category's library. */
function label(e: Partial<Entry> & { pick?: Entry[] } | undefined, lib: ResolvedCategory["library"]): void {
  if (!e) return;
  const known = e.play ? lib[e.play] : undefined;
  if (known) {
    e.label ??= known[0];
    e.about ??= known[1];
  }
  e.pick?.forEach((p) => label(p, lib));
}

/** Combine an ally file with its category into everything the engine runs on. */
export function resolveAlly(file: AllyFile, getCategory: CategoryLookup, getPatches?: PatchLookup): ResolvedAlly {
  if (file.schema !== "scroally.ally/1") throw new Error(`Scroally: ally "${file.id}" needs "schema": "scroally.ally/1"`);
  const m = resolveCategory(file.extends, getCategory, getPatches);
  if (file.override) merge(m, file.override);

  for (const dir of Object.values(m.moving)) for (const e of Object.values(dir ?? {})) label(e, m.library);
  m.resting.forEach((step) => label(step, m.library));
  label(m.wake, m.library);
  for (const e of Object.values(m.edges ?? {})) label(e, m.library);

  return Object.assign(m, {
    allyId: file.id,
    name: file.name,
    category: file.extends,
    viewBox: file.art?.viewBox ?? [64, 100],
    size: { full: file.size?.full ?? 44, compact: file.size?.compact ?? 16 },
  });
}

/** The entry for a direction and speed. Empty slots borrow from the other speed, then the other direction. */
export function movingEntry(m: ResolvedCategory, dir: "up" | "down", speed: "slow" | "fast"): Entry {
  const d = m.moving[dir] ?? m.moving[dir === "up" ? "down" : "up"] ?? {};
  return d[speed] ?? d.slow ?? d.fast ?? (m.resting[0] as Entry);
}

/** Every animation an ally can play, with the view it plays in. Used by preview() and tools. */
export function allEntries(m: ResolvedAlly): Entry[] {
  const out: Entry[] = [];
  const add = (e?: Partial<Entry> & { pick?: Entry[] }, view?: string) => {
    if (!e) return;
    if (e.play && !out.some((x) => x.play === e.play)) out.push({ ...(e as Entry), view: e.view ?? view });
    e.pick?.forEach((p) => add(p, e.view ?? view));
  };
  for (const dir of ["up", "down"] as const) for (const s of ["slow", "fast"] as const) add(m.moving[dir]?.[s]);
  m.resting.forEach((st) => add(st));
  add(m.wake);
  for (const e of Object.values(m.edges ?? {})) add(e);
  return out;
}
