import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { DESKTOP, MOBILE, NARROW, PAGE, postings, user } from "@/test/pages";
import { PostingsPage, PostingsPageSkeleton } from "@/features/applications/postings-page/postings-page";

// The postings page, whole, as /postings renders it (BIG-305): at a laptop's width and a phone's.

const meta = {
  title: "Pages/Postings",
  component: PostingsPage,
  args: { user, postings },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/postings" } } },
} satisfies Meta<typeof PostingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing scrolls sideways. */
async function expectNoSidewaysScroll(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
}

/**
 * "Postings" with Save posting on its right, a secondary button, as the header's + is the brand add;
 * Postings marked current in the header; the list with no filter, sort, or count line.
 */
export const Desktop: Story = {
  ...DESKTOP,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Postings" })).toBeVisible();
    const save = within(canvasElement.querySelector("main")!).getByRole("link", { name: "Save posting" });
    await expect(save).toBeVisible();
    await expect(save).toHaveAttribute("href", "/applications/new?save=posting");
    await expect(save).not.toHaveClass("btn-brand");
    const nav = canvas.getByRole("navigation", { name: "Signed in" });
    await expect(within(nav).getByRole("link", { name: "Postings" })).toHaveAttribute("aria-current", "page");
    await expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Home", "Postings", "Applications", "Interviews"]);
    await expect(canvas.getAllByRole("button", { name: /^Mark applied/ })).toHaveLength(2);
    await expect(canvas.queryByRole("radiogroup")).not.toBeInTheDocument();
    await expectNoSidewaysScroll(canvasElement);
  },
};

/** A phone: the header's floating + saves a posting instead of a heading button, and each row stacks. */
const phone: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Postings" })).toBeVisible();
    await expect(within(canvasElement.querySelector("main")!).queryByRole("link", { name: "Save posting" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Add" })).toBeVisible();
    const company = canvas.getByRole("link", { name: /^Open Alder & Finch\b/ }).getBoundingClientRect();
    const button = canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }).getBoundingClientRect();
    await expect(button.top).toBeGreaterThan(company.bottom);
    await expectNoSidewaysScroll(canvasElement);
  },
};
export const Mobile: Story = { ...phone, ...MOBILE };
export const Narrow: Story = { ...phone, ...NARROW };

/** With none: Bigfoot, "Postings you save show up here.", and Save posting. */
const empty: Story = {
  args: { postings: [] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Postings you save show up here.")).toBeVisible();
    const card = canvas.getByRole("region", { name: "Postings" });
    await expect(within(card).getByRole("link", { name: "Save posting" })).toHaveAttribute("href", "/applications/new?save=posting");
    await expectNoSidewaysScroll(canvasElement);
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/** Just after Save posting: `?added=<id>` marks its row. */
const justSaved: Story = {
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/postings", query: { added: "alder" } } } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('li[data-posting-id="alder"]')).toHaveClass("bg-brand-softer");
    await expect(canvasElement.querySelector('li[data-posting-id="kestrel"]')).not.toHaveClass("bg-brand-softer");
    await expectNoSidewaysScroll(canvasElement);
  },
};
export const JustSavedDesktop: Story = { ...justSaved, ...DESKTOP };
export const JustSavedMobile: Story = { ...justSaved, ...MOBILE };

/** While the postings load: the heading and Save posting, with skeleton rows where the postings go. */
export const Loading: Story = {
  ...DESKTOP,
  render: () => <PostingsPageSkeleton />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Loading your postings…")).toBeInTheDocument();
    await expect(canvas.getByRole("heading", { level: 1, name: "Postings" })).toBeVisible();
  },
};
export const LoadingMobile: Story = { ...Loading, ...MOBILE };
