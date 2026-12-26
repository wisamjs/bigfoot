import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { DESKTOP, NARROW } from "@/test/pages";
import { Navbar } from "@/features/landing/navbar/navbar";

// The landing page's header, signed out.

const meta = {
  component: Navbar,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Navbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  ...DESKTOP,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "#top");
    await expect(canvas.getByRole("button", { name: "Dark mode" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    await expect(canvas.getByRole("link", { name: "Find your Bigfoot" })).toHaveAttribute("href", "/sign-up");
    await expect(canvas.getByRole("link", { name: "Try the Demo" })).toHaveAttribute("href", "/demo/home");
    await expect(canvas.queryByRole("button", { name: "Open menu" })).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Dark mode" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    // The hero's Try the Demo is just below: the navbar keeps to one action on a phone.
    await expect(canvas.queryByRole("link", { name: "Try the Demo" })).not.toBeInTheDocument();
  },
};

export const PhoneMenuOpen: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open menu" }));
    await expect(canvas.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
    const menu = within(canvasElement.querySelector<HTMLElement>("#mobile-menu")!);
    await expect(menu.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    await expect(menu.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/sign-up");
    await expect(menu.getByText(/By continuing, you agree to our/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close menu" }));
    await expect(canvasElement.querySelector("#mobile-menu")).not.toBeInTheDocument();
  },
};
