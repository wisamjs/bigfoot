import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, waitFor, within } from "storybook/test";
import { FloatingAdd } from "@/features/shell/floating-add/floating-add";
import { ADDS } from "@/features/shell/nav/nav";

const meta = {
  component: FloatingAdd,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof FloatingAdd>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvas, canvasElement }) => {
    const add = canvas.getByRole("button", { name: "Add" });
    const box = add.getBoundingClientRect();
    const view = canvasElement.ownerDocument.documentElement;
    // A 56 px circle, 16 px in from the screen's bottom right.
    await expect([box.width, box.height]).toEqual([56, 56]);
    await expect(view.clientWidth - box.right).toBe(16);
  },
};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const drawer = await screen.findByRole("dialog", { name: "Add" });
    await expect(
      within(drawer)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(ADDS.map(({ label, href }) => [label, href]));
  },
};

export const LinkCloses: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add" }));
    const drawer = await screen.findByRole("dialog", { name: "Add" });
    await userEvent.click(within(drawer).getByRole("link", { name: "Add interview" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Add" })).not.toBeInTheDocument());
  },
};

export const NarrowPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: Closed.play,
};

export const HiddenFromTheSidebar: Story = {
  globals: { viewport: { value: "sidebar", isRotated: false } },
  play: async ({ canvasElement }) => {
    // From 1024 px the sidebar's + Add takes its place.
    await expect(canvasElement.querySelector('button[aria-label="Add"]')).not.toBeVisible();
  },
};
