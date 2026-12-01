// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULTS, apiKind } from "./settings.js";

describe("apiKind", () => {
  it("knows Bigfoot’s API, with or without a path", () => {
    expect(apiKind(DEFAULTS.apiUrl)).toBe("bigfoot");
    expect(apiKind("https://BIGFOOT-API.vercel.app/")).toBe("bigfoot");
  });

  it("takes a local API over http, on any port", () => {
    expect(apiKind("http://localhost:8000")).toBe("local");
    expect(apiKind("http://127.0.0.1:8000")).toBe("local");
    expect(apiKind("http://localhost")).toBe("local");
  });

  it("refuses any other API", () => {
    expect(apiKind("https://example.com")).toBeNull();
    expect(apiKind("http://bigfoot-api.vercel.app")).toBeNull();
    expect(apiKind("https://localhost:8000")).toBeNull();
    expect(apiKind("http://localhost.example.com")).toBeNull();
    expect(apiKind("http://192.168.1.5:8000")).toBeNull();
  });
});
