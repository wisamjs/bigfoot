// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { externalLink, showNotice } from "./dom.js";

describe("showNotice", () => {
  it("shows a title, text, and a link that opens in a new tab", () => {
    const box = document.createElement("div");
    box.hidden = true;
    showNotice(box, {
      kind: "error",
      title: "Already in Bigfoot",
      text: "Acme · Engineer.",
      link: { href: "https://x.example/a", text: "Open it" },
    });
    expect(box.hidden).toBe(false);
    expect(box.className).toBe("notice error");
    expect(box.querySelector("strong").textContent).toBe("Already in Bigfoot");
    expect(box.textContent).toBe("Already in BigfootAcme · Engineer. Open it");
    expect(box.querySelector("a")).toMatchObject({ href: "https://x.example/a", target: "_blank", rel: "noopener" });
  });

  it("replaces the last notice, and shows text alone as plain text", () => {
    const box = document.createElement("div");
    showNotice(box, { kind: "success", title: "Done" });
    showNotice(box, { text: "Testing the token…" });
    expect(box.className).toBe("notice");
    expect(box.innerHTML).toBe("Testing the token…");
  });
});

describe("externalLink", () => {
  it("opens in a new tab without giving the page a handle on the popup", () => {
    expect(externalLink("https://x.example/", "View").outerHTML).toBe(
      '<a href="https://x.example/" target="_blank" rel="noopener">View</a>',
    );
  });
});
