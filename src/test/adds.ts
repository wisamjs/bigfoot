import { expect, within } from "storybook/test";

// Checks for a signed-in page's adds in a story's play function: the header's + is the one
// way to add, so cards and page headings have none.

/**
 * The page's main has no add button of its own: its one brand button is the header's Add button. Pass
 * `empty` for a view whose empty state has its own brand button to add the first.
 */
export async function expectHeaderAddOnly(canvasElement: HTMLElement, { empty = false } = {}) {
  const main = within(canvasElement.querySelector("main")!);
  await expect(["Add application", "Add interview"].filter((name) => main.queryByRole("link", { name }))).toEqual([]);
  const brand = [...canvasElement.querySelectorAll<HTMLElement>(".btn-brand")].filter((button) => button.checkVisibility());
  const header = canvasElement.querySelector("header")!;
  await expect(brand.filter((button) => header.contains(button)).map((button) => button.getAttribute("aria-label"))).toEqual(["Add"]);
  await expect(brand.filter((button) => !header.contains(button))).toHaveLength(empty ? 1 : 0);
}
