import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { storyProblems } from "./check-stories.mjs";

const BADGE = "src/components/ui/badge";
const FIELD = "src/components/ui/field";

/** A tree of `folders`, where `files` maps each stories file that exists to its text. */
function check(folders: { path: string; files: string[] }[], files: Record<string, string>) {
  return storyProblems({ folders, read: (path: string) => files[path] ?? null });
}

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

  it("passes on the current tree", () => {
    expect(execFileSync("node", ["scripts/check-stories.mjs"], { encoding: "utf8" })).toContain("Stories: OK");
  });
});
