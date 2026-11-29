import * as Sentry from "@sentry/nextjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

afterEach(() => vi.resetAllMocks());

const report = (body: string) => new Request("http://localhost/api/csp-report", { method: "POST", headers: { "content-type": "application/csp-report" }, body });

describe("POST /api/csp-report", () => {
  it("tells Sentry the directive and the blocked origin, and nothing about the page", async () => {
    const response = await POST(
      report(
        JSON.stringify({
          "csp-report": {
            "document-uri": "https://bigfoot.wisamzaghal.com/journey/k7Qm2x9PaB",
            "effective-directive": "img-src",
            "blocked-uri": "https://tracker.example/pixel.gif",
          },
        }),
      ),
    );
    expect(response.status).toBe(204);
    expect(Sentry.captureMessage).toHaveBeenCalledWith("Content Security Policy blocked https://tracker.example (img-src)", {
      level: "warning",
      tags: { csp_directive: "img-src" },
    });
    expect(JSON.stringify(vi.mocked(Sentry.captureMessage).mock.calls)).not.toContain("k7Qm2x9PaB");
  });

  it("answers without telling Sentry when the body isn't a report", async () => {
    expect((await POST(report("not json"))).status).toBe(204);
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });
});
