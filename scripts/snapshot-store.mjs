// Where the Pages snapshots live: docs/snapshots/<page>/<state>-<theme>.png. A picture is
// rewritten only when a pixel changed, so an untouched page's snapshots stay as they were. They're
// stored as Chrome writes them: the folder is git-ignored, so size matters less than speed.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { PNG } from "pngjs";

export const ROOT = resolve(import.meta.dirname, "..");
export const SNAPSHOT_DIR = join(ROOT, "docs/snapshots");

/**
 * The story files under `root`/src whose title starts with Pages/, relative to `root`.
 * @param {string} root
 */
export function pagesStoryFiles(root = ROOT) {
  return readdirSync(join(root, "src"), { recursive: true })
    .filter((path) => path.endsWith(".stories.tsx"))
    .filter((path) => /title:\s*"Pages\//.test(readFileSync(join(root, "src", path), "utf8")))
    .map((path) => join("src", path))
    .sort();
}

/**
 * The snapshot's path from a Pages story's id: `pages-home--in-flight-mobile` in dark is
 * `home/in-flight-mobile-dark.png`. Any other story has none.
 * @param {string} storyId
 * @param {"dark" | "light"} theme
 * @returns {string | null}
 */
export function snapshotPath(storyId, theme) {
  const match = /^pages-([a-z0-9-]+)--([a-z0-9-]+)$/.exec(storyId);
  return match ? `${match[1]}/${match[2]}-${theme}.png` : null;
}

/**
 * How many pixels differ between two PNGs; Infinity when their sizes differ.
 * @param {Buffer} a
 * @param {Buffer} b
 */
export function changedPixels(a, b) {
  const one = PNG.sync.read(a);
  const two = PNG.sync.read(b);
  if (one.width !== two.width || one.height !== two.height) return Infinity;
  let changed = 0;
  for (let i = 0; i < one.data.length; i += 4) {
    if (one.data.readUInt32BE(i) !== two.data.readUInt32BE(i)) changed++;
  }
  return changed;
}

/**
 * A PNG's width in pixels, read from its header without decoding the picture.
 * @param {Buffer} png
 */
export function pngWidth(png) {
  return png.readUInt32BE(16);
}

/**
 * Writes `png` unless the file there has the same pixels, and logs `<path> <result>`. A picture whose width isn't `width` (the story's width times the scale) was scaled, and is refused.
 * @param {string} path
 * @param {Buffer} png
 * @param {{ dir?: string, log?: string, width?: number }} options
 * @returns {"added" | "changed" | "unchanged"}
 */
export function saveSnapshot(path, png, { dir = SNAPSHOT_DIR, log, width } = {}) {
  const file = checkedFile(path, png, dir, width);
  const existed = existsSync(file);
  let result = "unchanged";
  if (!existed || !samePicture(readFileSync(file), png)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, png);
    result = existed ? "changed" : "added";
  }
  if (log) appendFileSync(log, `${path} ${result}\n`);
  return result;
}

/** `path`'s file under `dir`, once it is inside `dir` and `png` is `width` pixels wide. */
function checkedFile(path, png, dir, width) {
  const file = join(dir, path);
  if (relative(dir, file).startsWith("..")) throw new Error(`Snapshot outside ${dir}: ${path}`);
  const actual = pngWidth(png);
  if (width !== undefined && actual !== width) throw new Error(`${path} is ${actual}px wide, not ${width}px: the picture was scaled`);
  return file;
}

/** The same bytes are the same picture; only different bytes need decoding to compare pixels. */
function samePicture(old, png) {
  return old.equals(png) || changedPixels(old, png) === 0;
}

/**
 * Deletes every PNG under `dir` not in `keep` (paths relative to `dir`), then any folder left empty.
 * @param {Set<string>} keep
 * @param {string} dir
 * @returns {string[]} the paths removed
 */
export function prune(keep, dir = SNAPSHOT_DIR) {
  if (!existsSync(dir)) return [];
  const removed = [];
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".png")) continue;
    const path = relative(dir, join(entry.parentPath, entry.name));
    if (!keep.has(path)) {
      rmSync(join(dir, path));
      removed.push(path);
    }
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const folder = join(dir, entry.name);
    if (entry.isDirectory() && readdirSync(folder).length === 0) rmdirSync(folder);
  }
  return removed.sort();
}

/**
 * After a passing run of the story tests that pictured the stories `log` lists, removes the pictures of stories that are gone and sums up the run.
 * @param {string} log
 * @param {{ dir?: string, seconds?: number }} options
 * @returns {{ problem: string } | { summary: string }}
 */
export function settleSnapshots(log, { dir = SNAPSHOT_DIR, seconds = 0 } = {}) {
  const lines = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [];
  if (lines.length === 0) return { problem: "No Pages story was pictured: is there a Pages/ story, and did the story tests run?" };
  const removed = prune(new Set(lines.map((line) => line.split(" ")[0])), dir);
  const count = (result) => lines.filter((line) => line.endsWith(` ${result}`)).length;
  const where = relative(process.cwd(), dir) || dir;
  const summary = [
    `Snapshots: ${lines.length} pictures in ${where}: ${count("added")} added, ${count("changed")} changed, ${removed.length} removed (${seconds}s)`,
    ...removed.map((path) => `  removed ${path}`),
  ];
  return { summary: summary.join("\n") };
}
