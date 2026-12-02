#!/usr/bin/env node
// Captures a page from scripts/pages.mjs at any width, in light and dark, to see a UI change the
// way job seekers do: narrow columns, wrapping labels, dark-mode contrast. Signed in, it uses its
// own job seeker holding the applications from scripts/dev-applications.mjs, emptied afterwards
// (none, for a state with `applications: "none"`).
//   npm run capture -- /home --width 1000 --selector 'section[aria-labelledby="interviews-title"]'
//   npm run capture -- /home --state header-menu --width 375 --theme dark
//   npm run capture -- '/applications/[id]' --state delete-confirmation
// Options:
//   --width <px>      viewport width (default 1440)
//   --theme <name>    light, dark or both (default both)
//   --selector <css>  capture only the first matching element (default: the full page)
//   --state <name>    enter one of the page's `states` from scripts/pages.mjs first
//   --expect <text>   pick the page whose `expect` is this text, where several share a path
//                     (default: the first; --list shows each page's)
//   --signed-out      capture the signed-out page
//   --out <dir>       where to write (default .next/captures)
//   --list            print each page's path, expect and states, and stop
//   --help            print this and stop
// Prints each image's path. Runs e2e/capture.spec.mts on Playwright, with this checkout's servers as
// smoke uses them. Images are at 2× scale (deviceScaleFactor 2): a 375px-wide page is 750 pixels
// wide, so double CSS pixels to crop.
// To look closer, crop or compare the PNGs with ImageMagick (Python's Pillow isn't installed):
//   magick in.png -crop 800x600+0+240 out.png          width x height + left + top, in image pixels (2× CSS)
//   magick compare -metric AE a.png b.png diff.png     prints how many pixels differ; diff.png marks them
// Without ImageMagick, read pixels in Node with pngjs (a dev dependency), as scripts/snapshot-store.mjs does.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pageList } from "./page-path.mjs";
import { PAGES } from "./pages.mjs";

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    width: { type: "string", default: "1440" },
    theme: { type: "string", default: "both" },
    selector: { type: "string" },
    state: { type: "string" },
    expect: { type: "string" },
    "signed-out": { type: "boolean", default: false },
    out: { type: "string", default: ".next/captures" },
    list: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});
if (options.help) {
  // The comment at the top of this file is the usage text.
  const usage = readFileSync(new URL(import.meta.url), "utf8").split("\nimport ")[0];
  console.log(usage.replace(/^#!.*\n/, "").replaceAll(/^\/\/ ?/gm, ""));
  process.exit(0);
}
if (options.list) {
  console.log(pageList(PAGES));
  process.exit(0);
}
const path = positionals[0] ?? "/home";
const signedIn = !options["signed-out"];
const width = Number(options.width);
const themes = options.theme === "both" ? ["light", "dark"] : [options.theme];

const index = PAGES.findIndex(
  (p) => p.path === path && p.signedIn === signedIn && !p.redirect && (options.expect === undefined || p.expect === options.expect),
);
if (index < 0) {
  const expecting = options.expect === undefined ? "" : ` expecting "${options.expect}"`;
  console.error(`No page ${path} (${signedIn ? "signed in" : "signed out"})${expecting} in scripts/pages.mjs`);
  process.exit(1);
}
const page = PAGES[index];
const state = options.state && page.states?.find((s) => s.name === options.state);
if (options.state && !state) {
  const names = (page.states ?? []).map((s) => s.name).join(", ") || "none";
  console.error(`No state "${options.state}" on ${path}; its states: ${names}`);
  process.exit(1);
}
if (!Number.isInteger(width) || width < 320 || !themes.every((t) => t === "light" || t === "dark")) {
  console.error("--width must be a whole number from 320, and --theme light, dark or both");
  process.exit(1);
}

const slug = [
  path
    .replaceAll(/[/[\]]/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "") || "landing",
  options.expect?.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
  state?.name,
  width,
]
  .filter(Boolean)
  .join("-");
mkdirSync(options.out, { recursive: true });

const capture = { page: index, state: state?.name, width, themes, selector: options.selector, out: options.out, slug };
const run = spawn("npx", ["playwright", "test", "--project=capture"], {
  stdio: "inherit",
  env: { ...process.env, CAPTURE_OPTIONS: JSON.stringify(capture) },
});
// Ctrl-C reaches Playwright too, which stops what it started; wait for it rather than leave first.
process.on("SIGINT", () => {});
for (const signal of ["SIGTERM", "SIGHUP"]) process.on(signal, () => run.kill("SIGINT"));
run.on("exit", (code) => process.exit(code ?? 1));
