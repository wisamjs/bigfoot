import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ApplicationsBreadcrumb, BackLink } from "@/features/shell/back-links/back-links";

// The way back over a signed-in page's heading: a back link, or the breadcrumb two steps
// from the applications list, both in one style that reads as a link with nothing hovered.

const meta = {
  component: BackLink,
  args: { href: "/applications", children: "Applications" },
} satisfies Meta<typeof BackLink>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One way-back link's look: brand pink (the fg-brand token, in light or dark), medium weight, 16 px. */
async function expectWayBackStyle(link: HTMLElement) {
  const brand = link.ownerDocument.createElement("span");
  brand.className = "text-fg-brand";
  link.ownerDocument.body.append(brand);
  const style = getComputedStyle(link);
  await expect(style.fontSize).toBe("16px");
  await expect(style.fontWeight).toBe("500");
  // cspell:disable-next-line -- "color" is the CSS property's own name.
  await expect(style.getPropertyValue("color")).toBe(getComputedStyle(brand).getPropertyValue("color"));
  brand.remove();
}

export const Back: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "Applications" });
    await expect(link).toHaveAttribute("href", "/applications");
    await expectWayBackStyle(link);
  },
};

export const Breadcrumb: Story = {
  render: () => <ApplicationsBreadcrumb href="/applications/a1">Datadog</ApplicationsBreadcrumb>,
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Breadcrumb" });
    await expect(nav).toHaveTextContent("Applications/Datadog");
    await expectWayBackStyle(canvas.getByRole("link", { name: "Applications" }));
    await expectWayBackStyle(canvas.getByRole("link", { name: "Datadog" }));
  },
};

export const BreadcrumbLongNamePhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  render: () => (
    <ApplicationsBreadcrumb href="/applications/a1">Featherstonehaugh-Brightwater-Saltmarsh Consolidated Holdings</ApplicationsBreadcrumb>
  ),
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    const link = canvas.getByRole("link", { name: /^Featherstonehaugh/ });
    await expect(link.getBoundingClientRect().right).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const BreadcrumbShortNamePhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  render: () => <ApplicationsBreadcrumb href="/applications/a1">Plaid</ApplicationsBreadcrumb>,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Plaid" })).toHaveClass("touch-target", "pointer-coarse:min-w-11");
  },
};
