import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import { resolve } from "node:path";

const shared = resolve(import.meta.dirname, "src/shared");

export default defineConfig({
  main: {
    resolve: { alias: { "@shared": shared } },
    build: {
      // The AI SDK packages are ESM-only, so bundle them into the CJS main
      // process output instead of requiring them at runtime.
      externalizeDeps: { exclude: ["ai", "@ai-sdk/openai-compatible", "zod"] },
    },
  },
  preload: {
    resolve: { alias: { "@shared": shared } },
  },
  renderer: {
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "src/renderer/src"),
        "@shared": shared,
      },
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
    ],
  },
});
