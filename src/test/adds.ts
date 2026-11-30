import { expect, within } from "storybook/test";

// Checks for a signed-in page's adds in a story's play function (BIG-272): the header's + is the one
// way to add, so cards and page headings have none.

/**
 * The page's main has no Add application or Add interview of its own, and its one brand button is
 * the header's +, named "Add": "+ Add" in the header on wide screens, floating at a phone's bottom
 * right (BIG-271). Pass `empty` for a view whose empty state adds its first ("Add your first
 * application"), its own brand button.
 */
export async function expectHeaderAddOnly(canvasElement: HTMLElement, { empty = false } = {}) {
  const main = within(canvasElement.querySelector("main")!);
  await expect(["Add application", "Add interview"].filter((name) => main.queryByRole("link", { name }))).toEqual([]);
  const brand = [...canvasElement.querySelectorAll<HTMLElement>(".btn-brand")].filter((button) => button.checkVisibility());
  const header = canvasElement.querySelector("header")!;
  await expect(brand.filter((button) => header.contains(button)).map((button) => button.getAttribute("aria-label"))).toEqual(["Add"]);
  await expect(brand.filter((button) => !header.contains(button))).toHaveLength(empty ? 1 : 0);
}
