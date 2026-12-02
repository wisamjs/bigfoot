#!/usr/bin/env node
// Every component folder has its own <folder>.stories.tsx, importing each of its components
// (CODING_STANDARDS.md, "Storybook shows the app as it is"). Whether they cover a change's states
// is review's call.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

/** The folders directly inside `parent`. */
function folders(parent) {
  return readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(parent, entry.name));
}

/** One folder per component: in the design system, the shared components, and each feature. */
const ROOTS = [...folders("src/components/ui"), ...folders("src/components/shared"), ...folders("src/features").flatMap(folders)];

/** A component file: a .tsx that is neither a test nor a story. */
const isComponent = (name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx") && !name.endsWith(".stories.tsx");

/**
 * What's wrong, one line each: a folder with components but no `<folder>.stories.tsx`, and a
 * component file its folder's stories don't import.
 * @param {{ folders: { path: string, files: string[] }[], read: (path: string) => string | null }} tree
 *   `files` are the names in each folder; `read` gives a file's text, or null when it doesn't exist.
 * @returns {string[]}
 */
export function storyProblems({ folders, read }) {
  return folders.flatMap(({ path, files }) => {
    const components = files.filter(isComponent);
    if (components.length === 0) return [];
    const name = `${basename(path)}.stories.tsx`;
    const stories = read(join(path, name));
    if (stories === null) {
      return [`${path}: add ${name}, one story per state (CODING_STANDARDS.md, "Storybook shows the app as it is")`];
    }
    return components
      .filter((file) => !imports(stories, `@/${join(path, file.replace(/\.tsx$/, "")).replace(/^src\//, "")}`))
      .map((file) => `${join(path, file)}: import it in ${name} and give it its own stories`);
  });
}

/** Whether `source` imports `module` (an `@/` path without its extension). */
function imports(source, module) {
  return source.includes(`from "${module}"`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = storyProblems({
    folders: ROOTS.map((path) => ({ path, files: readdirSync(path) })),
    read: (path) => (existsSync(path) ? readFileSync(path, "utf8") : null),
  });
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} problem${problems.length === 1 ? "" : "s"} with stories.`);
    process.exit(1);
  }
  console.log("Stories: OK");
}
