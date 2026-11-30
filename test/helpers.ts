import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { resolveAlly } from "../src/engine/resolve";
import type { AllyFile, Category, ResolvedAlly } from "../src/types";

const src = resolve(__dirname, "../src");
const read = (...p: string[]) => readFileSync(resolve(src, ...p), "utf8");

export const categoryIds = readdirSync(resolve(src, "categories"));
export const allyIds = readdirSync(resolve(src, "allies"));

export const categories: Record<string, Category> = Object.fromEntries(
  categoryIds.map((id) => [id, JSON.parse(read("categories", id, "category.json"))]),
);
export const categoryCss = (id: string) => read("categories", id, "category.css");
export const lookup = (id: string): Category | undefined => categories[id];

export const allyFile = (id: string): AllyFile => JSON.parse(read("allies", id, "ally.json"));
export const allySvg = (id: string) => read("allies", id, "ally.svg");
export const resolved = (id: string): ResolvedAlly => resolveAlly(allyFile(id), lookup);
