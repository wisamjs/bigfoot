import { describe, expect, it } from "vitest";
import { trackedNodeModules } from "./check-node-modules.mjs";

describe("trackedNodeModules", () => {
  it("passes a tree with no node_modules", () => {
    expect(trackedNodeModules(["package.json", "src/a.ts", "extension/src/b.js"])).toEqual([]);
  });

  it("names a file in node_modules at the root or at any depth", () => {
    expect(trackedNodeModules(["node_modules/a/index.js", "extension/node_modules/.package-lock.json", "src/a.ts"])).toEqual([
      "node_modules/a/index.js:1: tracked inside a node_modules folder: untrack it with git rm -r --cached",
      "extension/node_modules/.package-lock.json:1: tracked inside a node_modules folder: untrack it with git rm -r --cached",
    ]);
  });

  it("ignores a file or folder that only looks like one", () => {
    expect(trackedNodeModules(["docs/node_modules.md", "src/my_node_modules/a.ts", "node_modules"])).toEqual([]);
  });
});
