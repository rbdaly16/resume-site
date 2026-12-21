import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { profilesPlugin } from "./scripts/vite-plugin-profiles.ts";

// BASE_PATH is "/" for a custom domain, or "/<repo>/" for <user>.github.io/<repo>.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [react(), profilesPlugin()],
  // The world view lazy-loads MapLibre (~1 MB), so only visitors who open it download it.
  build: { chunkSizeWarningLimit: 1200 },
  test: { environment: "node" },
});
