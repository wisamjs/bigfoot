import { fileURLToPath } from "node:url";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { relative } from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
import { BaseSequencer, type BrowserCommand, type TestSpecification } from "vitest/node";
import { saveSnapshot as store, snapshotPath } from "./scripts/snapshot-store.mjs";

// happy-dom's focus model is too thin to prove a focus trap, so `npm run a11y` checks that in
// Chrome; Vitest can't render async Server Components, so smoke and a11y cover those pages.
// Snapshot runs draw at SNAPSHOT_SCALE, a retina screen's sharpness; other runs (CI's) at 1.

/** Pixels per CSS pixel in the pictures: they stay on this machine (git-ignored), so size matters little. */
const SNAPSHOT_SCALE = 2;
const SNAPSHOTS = Boolean(process.env.SNAPSHOTS_LOG);

/** Chrome's own capture: Playwright's element screenshot took about 0.8 s a picture, one at a time across tabs. */
const saveSnapshot: BrowserCommand<[storyId: string, theme: "dark" | "light", width: number]> = async (context, storyId, theme, width) => {
  const path = snapshotPath(storyId, theme);
  if (!path) throw new Error(`Not a Pages story: ${storyId}`);
  if (context.provider.name !== "playwright") throw new Error("saveSnapshot needs the Playwright provider");
  const { page, iframe } = context as typeof context & { page: import("playwright").Page; iframe: import("playwright").FrameLocator };
  const box = await iframe.locator(":root").boundingBox();
  if (!box) throw new Error(`The page of ${storyId} isn't showing`);
  // Whole pixels around the page, rounded out as Playwright's own element screenshot rounds them.
  const [x, y] = [Math.floor(box.x + 1e-3), Math.floor(box.y + 1e-3)];
  const clip = { x, y, width: Math.ceil(box.x + box.width - 1e-3) - x, height: Math.ceil(box.y + box.height - 1e-3) - y };
  const cdp = await page.context().newCDPSession(page);
  try {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "png",
      optimizeForSpeed: true,
      captureBeyondViewport: true,
      clip: { ...clip, scale: SNAPSHOT_SCALE },
    });
    store(path, Buffer.from(data, "base64"), { log: process.env.SNAPSHOTS_LOG, width: width * SNAPSHOT_SCALE });
  } finally {
    await cdp.detach();
  }
};

/** Sets the size of the window around the test frame, at least `width`×`height`; returns the old size. */
const sizeHost: BrowserCommand<[width: number, height: number]> = async (context, width, height) => {
  if (context.provider.name !== "playwright") throw new Error("sizeHost needs the Playwright provider");
  const { page } = context as typeof context & { page: import("playwright").Page };
  const old = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ width, height });
  return old;
};

const DETERMINISTIC_RENDERING = [
  "--disable-gpu",
  "--force-color-profile=srgb",
  "--font-render-hinting=none",
  "--disable-lcd-text",
  "--disable-skia-runtime-opts",
  "--disable-partial-raster",
];

/**
 * Vitest's order, but across projects: Vitest's own runs every unit file after the component files,
 * so the slowest unit files start late and end last.
 */
class SlowestFirst extends BaseSequencer {
  async sort(files: TestSpecification[]) {
    const last = (spec: TestSpecification) =>
      this.ctx.cache.getFileTestResults(`${spec.project.name}:${relative(this.ctx.config.root, spec.moduleId)}`);
    const failed = (spec: TestSpecification) => Number(last(spec)?.failed ?? false);
    const ms = (spec: TestSpecification) => last(spec)?.duration ?? Number.POSITIVE_INFINITY;
    // Two files with no last run give Infinity − Infinity, NaN, which `|| 0` counts as a tie.
    return (await super.sort(files)).toSorted((a, b) => failed(b) - failed(a) || ms(b) - ms(a) || 0);
  }
}

/**
 * Tests of the repo's tooling beside their scripts that must start a process: a lock held across
 * processes, and shutting down on a signal. They run with tests/ (eslint.config.mjs exempts them too).
 */
const PROCESS_TESTS = ["scripts/commit-lock.test.ts", "e2e/signals.test.mts"];

const resolve = { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } };

export default defineConfig({
  test: {
    // The default, one per core less one, starts 15 on a 16-core Mac. CI's runners have 4 cores, so
    // neither cap changes CI's runs.
    maxWorkers: 6,
    sequence: { sequencer: SlowestFirst },
    projects: [
      {
        resolve,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts", "eslint-rules/**/*.test.ts", "e2e/**/*.test.mts"],
          exclude: [...configDefaults.exclude, ...PROCESS_TESTS],
          setupFiles: ["./src/test/clock.ts"],
        },
      },
      // That the repo's config, layout, and tooling do what they claim, running the real tool (git,
      // ESLint, Node) where they must: `npm run test:repo`, outside the unit tests and their coverage.
      {
        test: {
          name: "repo",
          environment: "node",
          include: ["tests/**/*.test.ts", ...PROCESS_TESTS],
        },
      },
      // The Chrome extension's plain JavaScript, in Node; a test that needs a DOM asks for
      // happy-dom in its first line. No alias: Chrome loads the files without a bundler.
      {
        test: {
          name: "extension",
          environment: "node",
          include: ["extension/src/**/*.test.js"],
          setupFiles: ["./src/test/clock.ts"],
        },
      },
      {
        plugins: [react()],
        resolve,
        test: {
          name: "components",
          environment: "happy-dom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/clock.ts", "./src/test/setup.ts"],
        },
      },
      {
        plugins: [storybookTest({ configDir: fileURLToPath(new URL("./.storybook", import.meta.url)) })],
        test: {
          name: "storybook",
          // Each story file is a Chrome tab of about 800 MB; 12 at once, the default here, came to 13 GB.
          // A cap of its own needs a group of its own, which also runs after the other projects'.
          maxWorkers: 4,
          sequence: { groupOrder: 1 },
          setupFiles: ["./.storybook/snapshots.ts"],
          provide: { snapshots: SNAPSHOTS },
          browser: {
            commands: { saveSnapshot, sizeHost },
            enabled: true,
            headless: true,
            // The installed Chrome (preinstalled on CI), so nothing downloads. Reduced motion skips
            // animations, so play functions need no waitFor; the args keep text antialiasing the same
            // every run, so docs/snapshots/ changes only when a page does.
            provider: playwright({
              launchOptions: { channel: "chrome", args: DETERMINISTIC_RENDERING },
              contextOptions: { reducedMotion: "reduce", deviceScaleFactor: SNAPSHOTS ? SNAPSHOT_SCALE : 1 },
            }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // mock-data.ts is test data, not logic to test.
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.stories.tsx", "src/test/**", "src/lib/mock-data.ts"],
      reporter: ["text-summary", "html"],
      // Current coverage minus 2 points, rounded down. Raise these as tests are added; never lower
      // them. The global floor counts every file, src/lib's too; src/lib, the domain and data
      // access, also has its own, higher floor (CODING_STANDARDS.md, "Coverage floors").
      thresholds: {
        statements: 84,
        branches: 84,
        functions: 80,
        lines: 85,
        "src/lib/**": { statements: 97, branches: 97, functions: 98, lines: 97 },
      },
    },
  },
});
