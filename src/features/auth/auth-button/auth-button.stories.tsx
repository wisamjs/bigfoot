import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { signInWithGoogle } from "@/app/actions";
import { NARROW } from "@/test/pages";
import { GoogleAuthButton } from "@/features/auth/auth-button/auth-button";

// The Google sign-in button. Signing in is mocked (src/app/__mocks__/actions.ts).

const meta = {
  component: GoogleAuthButton,
  args: { children: "Continue with Google", size: "xl" },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof GoogleAuthButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Continue with Google" });
    await expect(button).toHaveClass("btn-brand");
    await userEvent.click(button);
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalled());
  },
};

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Continue with Google" })).toHaveFocus();
  },
};

export const Tertiary: Story = {
  args: { variant: "tertiary", size: "md", children: "Sign in" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sign in" })).toHaveClass("btn-tertiary");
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
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Continue with Google" }).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};
