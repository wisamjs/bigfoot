import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { NARROW } from "@/test/pages";
import { AuthCard } from "@/features/auth/auth-card/auth-card";

// The body of /sign-in and /sign-up. Signing in is mocked (src/app/__mocks__/actions.ts).

const meta = {
  component: AuthCard,
} satisfies Meta<typeof AuthCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Welcome to Bigfoot" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    const demo = canvas.getByRole("link", { name: "Try the Demo" });
    await expect(demo).toHaveAttribute("href", "/demo/home");
    await expect(demo).toHaveAccessibleDescription("The Demo uses made-up data that stays in this browser.");
    const note = within(canvas.getByText(/By continuing, you agree to our/));
    await expect(note.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    await expect(canvasElement.querySelector('input[name="next"]')).not.toBeInTheDocument();
  },
};

export const ReturnsToPage: Story = {
  args: { next: "/applications/lumen" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('input[name="next"]')).toHaveValue("/applications/lumen");
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
