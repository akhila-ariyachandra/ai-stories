import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Projects inherit the plugins and aliases below
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "src/renderer/src"),
      "@shared": resolve(import.meta.dirname, "src/shared"),
    },
  },
  test: {
    // Shared on-disk cache writes can fail on Windows when two Vitest processes run at once
    fsModuleCache: false,
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["src/{main,shared}/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "components",
          environment: "jsdom",
          include: ["src/renderer/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/renderer/src/test/setup.ts"],
          css: false,
        },
      },
    ],
  },
});
