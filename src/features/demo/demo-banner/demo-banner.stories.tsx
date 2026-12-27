import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
import { expect, fn } from "storybook/test";
import { AppModeProvider, SERVER_ACTIONS, type DemoControls } from "@/features/shell";
import { DemoBanner } from "@/features/demo/demo-banner/demo-banner";
import { MOBILE, NARROW } from "@/test/pages";

// Above every Demo page: what the Demo is, Sign in with Google (mocked), and Reset Demo.

const requestReset = fn();

function inDemo(persistent: boolean) {
  const demo: DemoControls = { requestReset, download: fn(), persistent };
  return (Story: () => ReactNode) => (
    <AppModeProvider actions={SERVER_ACTIONS} demo={demo}>
      <Story />
    </AppModeProvider>
  );
}

const meta = {
  component: DemoBanner,
  decorators: [inDemo(true)],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DemoBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Kept: Story = {
  play: async ({ canvas, userEvent }) => {
    const banner = canvas.getByRole("complementary", { name: "Demo" });
    await expect(banner).toHaveTextContent("This is the Demo. Changes stay in this browser.");
    await expect(canvas.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Reset Demo" }));
    await expect(requestReset).toHaveBeenCalled();
  },
};

export const NotKept: Story = {
  // Local storage is missing, blocked, or full: the Demo works for the visit and says so.
  decorators: [inDemo(false)],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("complementary", { name: "Demo" })).toHaveTextContent("Changes won’t be kept after you close this tab.");
  },
};

export const Phone: Story = { ...MOBILE };

export const Narrow: Story = {
  ...NARROW,
  play: async ({ canvas }) => {
    // Two lines at 320 px, each as tall as a 44 px button at most.
    const banner = canvas.getByRole("complementary", { name: "Demo" });
    await expect(banner.getBoundingClientRect().height).toBeLessThanOrEqual(2 * 44 + 16);
  },
};
