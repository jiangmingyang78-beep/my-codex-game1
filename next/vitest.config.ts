import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{shared,past,present,future,app,tools}/**/*.test.ts"],
  },
});
