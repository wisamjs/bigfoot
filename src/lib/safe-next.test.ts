import { describe, expect, it } from "vitest";
import { safeNext, signInHref } from "./safe-next";

describe("safeNext", () => {
  it.each([
    "/home",
    "/home?month=2026-12&day=2026-12-04",
    "/applications/a1/interviews/i1",
    "/account#tokens",
  ])("follows a path on Bigfoot: %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    ["an absolute URL", "https://evil.example/home"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash read as a slash", "/\\evil.example"],
    ["a scheme", "data:text/html,hi"],
    ["a tab the URL parser drops, leaving //", "/\t/evil.example"],
    ["a relative path", "home"],
    ["nothing", ""],
    ["no value", undefined],
    ["a list of values", ["/home"]],
  ])("falls back to Home for %s", (_, value) => {
    expect(safeNext(value)).toBe("/home");
  });
});

describe("signInHref", () => {
  it("carries the path, with its search, in next", () => {
    const url = new URL(signInHref("/home?month=2026-12"), "http://localhost");
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe("/home?month=2026-12");
  });
});
