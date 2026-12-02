import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { Container } from "@/components/ui";
import type { CurrentUser } from "@/lib/current-user";
import { AppShell } from "@/features/shell/app-shell/app-shell";

// Every signed-in page's frame around a tall page: the sidebar from 1024 px, the header under it.
const user: CurrentUser = {
  id: "u1",
  name: "Alex Morgan",
  firstName: "Alex",
  email: "alex.morgan@example.com",
  image: null,
};

const meta = {
  component: AppShell,
  args: {
    user,
    current: "/applications",
    children: (
      <main id="main" className="py-8">
        <Container>
          <h1 className="m-0 type-page-title text-heading">Applications</h1>
          <div className="h-480" />
        </Container>
      </main>
    ),
  },
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "wide", isRotated: false } },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

const shown = (canvasElement: HTMLElement, selector: string) => canvasElement.querySelector(selector)!.checkVisibility();

/** No sideways scroll, at any width. */
async function expectNoSidewaysScroll(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
}

/** The sidebar on the left, no header, the page and footer in the column beside it; the sidebar stays put as the page scrolls. */
async function expectSidebar(canvasElement: HTMLElement) {
  await expect(shown(canvasElement, '[data-slot="sidebar"]')).toBe(true);
  await expect(shown(canvasElement, "header")).toBe(false);
  const sidebar = canvasElement.querySelector('[data-slot="sidebar"]')!;
  await expect(sidebar.getBoundingClientRect().left).toBe(0);
  await expect(["main", "footer"].map((selector) => canvasElement.querySelector(selector)!.getBoundingClientRect().left)).toEqual([
    248, 248,
  ]);
  await expectNoSidewaysScroll(canvasElement);
  const view = canvasElement.ownerDocument.defaultView!;
  view.scrollTo(0, 600);
  await waitFor(() => expect(sidebar.getBoundingClientRect().top).toBe(0));
  view.scrollTo(0, 0);
}

/** The header across the top, no sidebar. */
async function expectHeader(canvasElement: HTMLElement) {
  await expect(shown(canvasElement, '[data-slot="sidebar"]')).toBe(false);
  await expect(shown(canvasElement, "header")).toBe(true);
  await expect(canvasElement.querySelector("main")!.getBoundingClientRect().left).toBe(0);
  await expectNoSidewaysScroll(canvasElement);
}

export const Wide: Story = { play: async ({ canvasElement }) => expectSidebar(canvasElement) };

export const WideLight: Story = { globals: { theme: "light" }, play: Wide.play };

export const AtSidebarWidth: Story = { globals: { viewport: { value: "sidebar", isRotated: false } }, play: Wide.play };

export const BelowSidebar: Story = {
  globals: { viewport: { value: "belowSidebar", isRotated: false } },
  play: async ({ canvasElement }) => expectHeader(canvasElement),
};

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, play: BelowSidebar.play };

export const PhoneLight: Story = { globals: { viewport: { value: "phone", isRotated: false }, theme: "light" }, play: BelowSidebar.play };

export const PhoneNarrow: Story = { globals: { viewport: { value: "mobile1", isRotated: false } }, play: BelowSidebar.play };

export const Loading: Story = { args: { user: undefined }, play: Wide.play };
