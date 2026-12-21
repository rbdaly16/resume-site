/**
 * The Studio: a local-only editor for profiles (npm run studio).
 * It is a separate app from the public site and is never built or deployed.
 */
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleApi } from "./studio/server/api.ts";

function studioApi(): Plugin {
  return {
    name: "studio-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handleApi(req, res, next));
    },
  };
}

export default defineConfig(({ mode }) => {
  // Make ANTHROPIC_* values from .env available to the Claude SDK.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "ANTHROPIC_"))) {
    process.env[key] ??= value;
  }
  return {
    root: "studio",
    envDir: "..",
    plugins: [react(), studioApi()],
    server: { port: 5174, host: "127.0.0.1", fs: { allow: [".."] } },
  };
});
