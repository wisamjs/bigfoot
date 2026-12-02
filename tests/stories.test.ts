// Every component folder has its own <folder>.stories.tsx, importing each of its components
// (CODING_STANDARDS.md, "Storybook shows the app as it is"). Whether they cover a change's states
// is review's call.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";

type Folder = { path: string; files: string[] };

/** The folders directly inside `parent`. */
function folders(parent: string) {
  return readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(parent, entry.name));
}

/** A component file: a .tsx that is neither a test nor a story. */
const isComponent = (name: string) => name.endsWith(".tsx") && !name.endsWith(".test.tsx") && !name.endsWith(".stories.tsx");

/**
 * What's wrong, one line each: a folder with components but no `<folder>.stories.tsx`, and a
 * component file its folder's stories don't import. `read` gives a file's text, or null when it doesn't exist.
 */
function storyProblems(tree: Folder[], read: (path: string) => string | null) {
  return tree.flatMap(({ path, files }) => {
    const components = files.filter(isComponent);
    if (components.length === 0) return [];
    const name = `${basename(path)}.stories.tsx`;
    const stories = read(join(path, name));
    if (stories === null) {
      return [`${path}: add ${name}, one story per state (CODING_STANDARDS.md, "Storybook shows the app as it is")`];
    }
    return components
      .filter((file) => !stories.includes(`from "@/${join(path, file.replace(/\.tsx$/, "")).replace(/^src\//, "")}"`))
      .map((file) => `${join(path, file)}: import it in ${name} and give it its own stories`);
  });
}

const BADGE = "src/components/ui/badge";
const FIELD = "src/components/ui/field";

/** The problems in `tree`, where `files` maps each stories file that exists to its text. */
function check(tree: Folder[], files: Record<string, string>) {
  return storyProblems(tree, (path) => files[path] ?? null);
}

describe("every component folder", () => {
  it("has its own stories, importing each of its components", () => {
    // One folder per component: in the design system, the shared components, and each feature.
    const roots = [...folders("src/components/ui"), ...folders("src/components/shared"), ...folders("src/features").flatMap(folders)];
    const tree = roots.map((path) => ({ path, files: readdirSync(path) }));
    expect(storyProblems(tree, (path) => (existsSync(path) ? readFileSync(path, "utf8") : null))).toEqual([]);
  });
});

describe("storyProblems", () => {
  it("passes a folder whose stories import its component", () => {
    expect(
      check([{ path: BADGE, files: ["badge.tsx", "badge.stories.tsx"] }], {
        [`${BADGE}/badge.stories.tsx`]: 'import { Badge } from "@/components/ui/badge/badge";',
      }),
    ).toEqual([]);
  });

  it("fails a folder with a component and no stories named after the folder", () => {
    expect(check([{ path: BADGE, files: ["badge.tsx", "pill.stories.tsx"] }], {})).toEqual([
      expect.stringMatching(/^src\/components\/ui\/badge: add badge\.stories\.tsx/),
    ]);
  });

  it("fails a component file the folder's stories don't import", () => {
    expect(
      check([{ path: FIELD, files: ["field.tsx", "field-error.tsx", "field.stories.tsx"] }], {
        [`${FIELD}/field.stories.tsx`]: 'import { Field } from "@/components/ui/field/field";',
      }),
    ).toEqual([`${FIELD}/field-error.tsx: import it in field.stories.tsx and give it its own stories`]);
  });

  it("skips a folder with no component, such as one of plain functions", () => {
    expect(check([{ path: "src/features/shell/nav", files: ["nav.ts", "nav.test.ts"] }], {})).toEqual([]);
  });

  it("doesn't count a test or a story as a component", () => {
    expect(
      check([{ path: BADGE, files: ["badge.tsx", "badge.test.tsx", "badge.stories.tsx"] }], {
        [`${BADGE}/badge.stories.tsx`]: 'import { Badge } from "@/components/ui/badge/badge";',
      }),
    ).toEqual([]);
  });
});
