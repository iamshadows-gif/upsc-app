import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// base './' keeps the built app relocatable (it uses a HashRouter, so any static host works).
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { allowedHosts: [".e2b.app"] },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
