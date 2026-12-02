import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { NARROW } from "@/test/pages";
import { SignInNote } from "@/features/auth/sign-in-note/sign-in-note";

// What signing in agrees to, shown with the sign-in buttons.

const meta = {
  component: SignInNote,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof SignInNote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    await expect(canvas.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    await expect(canvas.getByText(/shares your name, email, and photo with Bigfoot/)).toBeVisible();
  },
};

export const Phone: Story = { ...NARROW, play: Default.play };
