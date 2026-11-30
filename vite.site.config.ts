// Builds the demo page into site/ for GitHub Pages.
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { outDir: "../site", emptyOutDir: true },
});
