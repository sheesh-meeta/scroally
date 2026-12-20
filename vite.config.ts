import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { transform } from "esbuild";
import { defineConfig, type Plugin } from "vitest/config";

const src = resolve(__dirname, "src");
const allies = Object.fromEntries(
  readdirSync(resolve(src, "allies")).map((name) => [`allies/${name}`, resolve(src, "allies", name, "index.ts")]),
);

/** Vite leaves ES library output unminified. Minify the finished files so CDN users get small downloads too. */
const minify: Plugin = {
  name: "minify-chunks",
  apply: "build",
  async renderChunk(code) {
    const out = await transform(code, { minify: true, format: "esm", target: "es2020", legalComments: "none" });
    return { code: out.code, map: null };
  },
};

export default defineConfig({
  plugins: [minify],
  build: {
    target: "es2020",
    lib: {
      entry: { index: resolve(src, "index.ts"), core: resolve(src, "core.ts"), react: resolve(src, "react.ts"), lottie: resolve(src, "lottie.ts"), rive: resolve(src, "rive.ts"), ...allies },
      formats: ["es"],
    },
    rollupOptions: {
      external: ["react"],
      output: { chunkFileNames: "chunks/[name]-[hash].js" },
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
  },
});
