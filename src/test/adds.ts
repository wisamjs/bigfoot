import { expect, within } from "storybook/test";

// Checks for a signed-in page's adds in a story's play function: the sidebar's + Add, or the
// header's + under 1024 px, is the one way to add, so cards and page headings have none.

/**
 * The page's main has no add button of its own: its one brand button is the sidebar's or the header's Add. Pass
 * `empty` for a view whose empty state has its own brand button to add the first.
 */
export async function expectShellAddOnly(canvasElement: HTMLElement, { empty = false } = {}) {
  const main = within(canvasElement.querySelector("main")!);
  await expect(["Add application", "Add interview"].filter((name) => main.queryByRole("link", { name }))).toEqual([]);
  const brand = [...canvasElement.querySelectorAll<HTMLElement>(".btn-brand")].filter((button) => button.checkVisibility());
  const shell = [...canvasElement.querySelectorAll(':is(header, [data-slot="sidebar"])')];
  const inShell = (button: HTMLElement) => shell.some((frame) => frame.contains(button));
  await expect(brand.filter(inShell).map((button) => button.getAttribute("aria-label"))).toEqual(["Add"]);
  await expect(brand.filter((button) => !inShell(button))).toHaveLength(empty ? 1 : 0);
}
