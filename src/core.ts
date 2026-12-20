/**
 * Scroally core: the <scro-ally> element and the API, without any built-in allies.
 * Import allies one by one from "scroally/allies/<name>", or register your own.
 */
import { ScroallyElement } from "./element";

export { ScroallyElement, type ScroallyChange } from "./element";
export {
  checkAlly,
  customizeCategory,
  defineCategory,
  getAlly,
  getCategory,
  listAllies,
  listCategories,
  registerAlly,
  resetCategory,
  resolveAlly,
} from "./engine/registry";
export { merge } from "./engine/resolve";
export { registerRenderer, type Renderer, type RenderInstance, type RenderTarget } from "./dom/renderers";
export type * from "./types";

if (typeof window !== "undefined" && window.customElements && !customElements.get("scro-ally")) {
  customElements.define("scro-ally", ScroallyElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "scro-ally": ScroallyElement;
  }
}
