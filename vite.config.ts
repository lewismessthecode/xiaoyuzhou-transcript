import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    middlewareMode: true
  },
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["src/test/setup.ts"]
  },
  build: {
    outDir: "dist/client"
  }
});
