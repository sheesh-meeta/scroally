import { defineCategory, getCategory } from "../../engine/registry";
import type { Category } from "../../types";
import category from "./category.json";
import css from "./category.css?inline";

if (!getCategory(category.id)) defineCategory(category as unknown as Category, css);
