import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePrefetchRoutes } from "@/hooks/use-prefetch-routes";

const prefetch = vi.fn();
// One router for the page's life, as Next.js gives.
const router = { prefetch };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => prefetch.mockReset());

/** The hrefs asked for so far, in the order asked. */
const prefetched = () => prefetch.mock.calls.map(([href]) => href);
/** Next.js saying the prefetch of `href` went stale, as after a Server Action expires its data. */
function invalidate(href: string) {
  const [, options] = prefetch.mock.calls.findLast(([h]) => h === href)!;
  options.onInvalidate();
}
/** Renders the hook with `hrefs`, which `rerender` changes as a page's new render would. */
const prefetchOf = (hrefs: readonly string[]) =>
  renderHook(({ list }: { list: readonly string[] }) => usePrefetchRoutes(list), { initialProps: { list: hrefs } });

describe("usePrefetchRoutes (BIG-205)", () => {
  it("asks for the pages last first, as Next.js fetches the newest prefetch first", () => {
    prefetchOf(["/a/r3", "/a/r2", "/a/r1"]);
    expect(prefetched()).toEqual(["/a/r1", "/a/r2", "/a/r3"]);
  });

  it("prefetches the whole page, not only what the route's pages share", () => {
    prefetchOf(["/a/r1"]);
    expect(prefetch).toHaveBeenCalledWith("/a/r1", expect.objectContaining({ kind: "full" }));
  });

  it("prefetches a page again once its prefetch goes stale, as after a save", () => {
    prefetchOf(["/a/r2", "/a/r1"]);
    invalidate("/a/r1");
    expect(prefetched()).toEqual(["/a/r1", "/a/r2", "/a/r1"]);
  });

  it("doesn't prefetch again when the page renders the same list anew", () => {
    const { rerender } = prefetchOf(["/a/r1"]);
    rerender({ list: ["/a/r1"] });
    expect(prefetched()).toEqual(["/a/r1"]);
  });

  it("prefetches the new list when it changes, as after an interview is added", () => {
    const { rerender } = prefetchOf(["/a/r1"]);
    rerender({ list: ["/a/r2", "/a/r1"] });
    expect(prefetched()).toEqual(["/a/r1", "/a/r1", "/a/r2"]);
  });

  it("stops once the page is left, even when a prefetch then goes stale", () => {
    const { unmount } = prefetchOf(["/a/r1"]);
    unmount();
    invalidate("/a/r1");
    expect(prefetched()).toEqual(["/a/r1"]);
  });

  it("prefetches nothing for an empty list", () => {
    prefetchOf([]);
    expect(prefetch).not.toHaveBeenCalled();
  });
});
