import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { BasePathProvider, Link } from "@/components/shared/app-link/app-link";

// A signed-in link, as the app and the Demo give it: the Demo puts /demo before an app page's
// address, and leaves any other page's as it is.

function Links() {
  return (
    <nav className="flex flex-col gap-2">
      <Link href="/applications?show=closed">Applications</Link>
      <Link href="/privacy">Privacy Policy</Link>
    </nav>
  );
}

const meta = { component: Links } satisfies Meta<typeof Links>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedIn: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/applications?show=closed");
    await expect(canvas.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  },
};

export const InTheDemo: Story = {
  decorators: [
    (Story) => (
      <BasePathProvider base="/demo">
        <Story />
      </BasePathProvider>
    ),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/demo/applications?show=closed");
    await expect(canvas.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  },
};
