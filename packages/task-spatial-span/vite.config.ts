import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2018",
    lib: {
      entry: resolve(__dirname, "src/main.ts"),
      name: "QuickTasksSpatialSpan",
      formats: ["iife"],
      fileName: () => "spatial-span.js",
    },
    outDir: "dist",
    emptyOutDir: true,
    minify: "esbuild",
    sourcemap: false,
    rollupOptions: {
      output: { inlineDynamicImports: true, extend: true },
    },
  },
});
