// The extension's own Vitest config. Without it, Vitest walks up to the Bigfoot app's
// vitest.config.mts, which loads Next.js and Storybook.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["test/**/*.test.js"] },
});
