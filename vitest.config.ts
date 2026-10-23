import { defineConfig } from "vitest/config";

// Only the app-owned tests that run in plain Node. The legacy tests/convex
// suite predates any runner here and needs a Convex runtime.
export default defineConfig({
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
