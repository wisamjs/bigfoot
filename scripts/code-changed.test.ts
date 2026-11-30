import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { changes, isDoc, isExtension } from "./code-changed.mjs";

const code = (paths: string[]) => changes(paths).code;

describe("changes: code", () => {
  it("is false when every path is a .md file", () => {
    expect(code(["README.md", "docs/guide.md", "GLOSSARY.md", "extension/README.md"])).toBe(false);
  });

  it("is true when one path is not a .md file", () => {
    expect(code(["README.md", "src/app/page.tsx"])).toBe(true);
  });

  it("is true when a deleted or renamed file was code, listed by its old path", () => {
    expect(code(["docs/notes.md", "src/old.ts"])).toBe(true);
    expect(code(["docs/old.md", "docs/new.md"])).toBe(false);
  });

  it("is not fooled by paths that only look like docs", () => {
    expect(code(["README.md/../package.json"])).toBe(true);
    expect(code(["notes.md.js"])).toBe(true);
    expect(code(["docs/notes.md/"])).toBe(true);
    expect(code(["../outside.md"])).toBe(true);
    expect(code(["/etc/passwd.md"])).toBe(true);
    expect(code(["README.md/.."])).toBe(true);
    expect(code(["README.MD"])).toBe(true);
  });
});

describe("changes: app and extension", () => {
  it("counts everything for an empty list", () => {
    expect(changes([])).toEqual({ code: true, app: true, extension: true });
  });

  it("is the app alone for code outside extension/", () => {
    expect(changes(["src/app/page.tsx", "api/app/job_boards.py"])).toEqual({ code: true, app: true, extension: false });
  });

  it("is the extension alone for code under extension/, its README aside", () => {
    expect(changes(["extension/src/popup.js", "extension/README.md", "GLOSSARY.md"])).toEqual({
      code: true,
      app: false,
      extension: true,
    });
  });

  it("is both for code in both", () => {
    expect(changes(["extension/src/api.js", "api/app/main.py"])).toEqual({ code: true, app: true, extension: true });
  });

  it("is both for an API change the extension's contract tests read", () => {
    expect(changes(["api/openapi.json"])).toEqual({ code: true, app: true, extension: true });
    expect(changes(["api/app/auth.py"])).toEqual({ code: true, app: true, extension: true });
    expect(changes(["api/app/main.py"])).toMatchObject({ extension: false });
  });

  it("is both for a CI change, which runs both", () => {
    expect(changes([".github/workflows/ci.yml"])).toEqual({ code: true, app: true, extension: true });
  });

  it("is neither for docs alone", () => {
    expect(changes(["extension/README.md"])).toEqual({ code: false, app: false, extension: false });
  });

  it("counts a file moved out of extension/ as the app's too", () => {
    expect(changes(["extension/src/boards.js", "src/lib/boards.ts"])).toMatchObject({ app: true, extension: true });
  });

  it("is not fooled by paths that only look like the extension's", () => {
    expect(changes(["extension/../package.json"])).toMatchObject({ app: true, extension: false });
    expect(changes(["extensions/x.js"])).toMatchObject({ app: true, extension: false });
    expect(changes(["../extension/x.js"])).toMatchObject({ app: true, extension: false });
  });
});

describe("isDoc and isExtension", () => {
  it("resolve the path first", () => {
    expect(isDoc("docs/../README.md")).toBe(true);
    expect(isExtension("src/../extension/src/api.js")).toBe(true);
    expect(isExtension("extension")).toBe(false);
  });
});

describe("the command line", () => {
  const run = (input: string) => execFileSync("node", ["scripts/code-changed.mjs"], { input, encoding: "utf8" }).trim();

  it("prints all false for .md-only paths", () => {
    expect(run("README.md\ndocs/a.md\n")).toBe("code=false\napp=false\nextension=false");
  });

  it("prints the app for app paths, and everything for no paths", () => {
    expect(run("README.md\npackage.json\n")).toBe("code=true\napp=true\nextension=false");
    expect(run("")).toBe("code=true\napp=true\nextension=true");
  });

  it("prints the extension alone for extension paths", () => {
    expect(run("extension/src/popup.js\n")).toBe("code=true\napp=false\nextension=true");
  });
});
