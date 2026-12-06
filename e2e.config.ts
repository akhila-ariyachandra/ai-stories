import { electron } from "@e2e-dev/electron";
import type { E2EConfig } from "e2e";

export default {
  targets: [
    {
      name: "electron",
      engine: electron(),
      // Launches package.json#main, so run `pnpm build` first
      app: { appPath: "." },
    },
  ],
} satisfies E2EConfig;
