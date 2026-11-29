import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeletedNotice } from "@/features/applications/deleted-notice/deleted-notice";

vi.mock("next/navigation", () => import("@/test/navigation"));

afterEach(() => window.history.replaceState(null, "", "/"));

describe("DeletedNotice", () => {
  it("says the interview was deleted, then drops the search param so a refresh doesn't repeat it", async () => {
    window.history.replaceState(null, "", "/applications/birch?deleted=interview&other=1");
    render(<DeletedNotice />);
    expect(await screen.findByRole("status")).toHaveTextContent("Interview deleted");
    expect(window.location.pathname).toBe("/applications/birch");
    expect(window.location.search).toBe("?other=1");
  });

  it("stays empty otherwise", () => {
    window.history.replaceState(null, "", "/applications/birch");
    render(<DeletedNotice />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
