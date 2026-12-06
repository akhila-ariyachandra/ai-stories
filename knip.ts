import type { KnipConfig } from "knip";

// Knip's electron-vite plugin finds the main, preload and renderer entries
const config: KnipConfig = {
  entry: ["e2e.config.ts", "tests/**/*.e2e.ts"],
  project: ["src/**/*.{ts,tsx,css}", "tests/**/*.ts"],
};

export default config;
