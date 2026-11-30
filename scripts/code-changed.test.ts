import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { isDoc, codeChanged } from "./code-changed.mjs";

describe("codeChanged", () => {
  it("is false when every path is a .md file", () => {
    expect(codeChanged(["README.md", "docs/guide.md", "GLOSSARY.md"])).toBe(false);
  });

  it("is true when one path is not a .md file", () => {
    expect(codeChanged(["README.md", "src/app/page.tsx"])).toBe(true);
  });

  it("is true for an empty list", () => {
    expect(codeChanged([])).toBe(true);
  });

  it("is true when a deleted or renamed file was code, listed by its old path", () => {
    expect(codeChanged(["docs/notes.md", "src/old.ts"])).toBe(true);
    expect(codeChanged(["docs/old.md", "docs/new.md"])).toBe(false);
  });

  it("is not fooled by paths that only look like docs", () => {
    expect(codeChanged(["README.md/../package.json"])).toBe(true);
    expect(codeChanged(["notes.md.js"])).toBe(true);
    expect(codeChanged(["docs/notes.md/"])).toBe(true);
    expect(codeChanged(["../outside.md"])).toBe(true);
    expect(codeChanged(["/etc/passwd.md"])).toBe(true);
    expect(codeChanged(["README.md/.."])).toBe(true);
    expect(codeChanged(["README.MD"])).toBe(true);
  });
});

describe("isDoc", () => {
  it("accepts a .md path that normalizes to a .md path", () => {
    expect(isDoc("docs/../README.md")).toBe(true);
  });
});

describe("the command line", () => {
  const run = (input: string) => execFileSync("node", ["scripts/code-changed.mjs"], { input, encoding: "utf8" }).trim();

  it("prints code=false for .md-only paths", () => {
    expect(run("README.md\ndocs/a.md\n")).toBe("code=false");
  });

  it("prints code=true for other paths and for no paths", () => {
    expect(run("README.md\npackage.json\n")).toBe("code=true");
    expect(run("")).toBe("code=true");
  });
});
