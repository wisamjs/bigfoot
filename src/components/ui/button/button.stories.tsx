import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { expect, fn } from "storybook/test";
import { Button } from "@/components/ui/button/button";

const meta = {
  component: Button,
  args: { children: "Add application", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["brand", "secondary", "tertiary", "danger", "link", "inline", "muted", "row"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg", "xl"] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Brand: Story = {};
export const Secondary: Story = { args: { variant: "secondary", children: "Cancel" } };
export const Tertiary: Story = { args: { variant: "tertiary", children: "Show closed" } };

export const Row: Story = {
  args: { variant: "row", children: "Sign out" },
  render: (args) => (
    <div className="max-w-sm">
      <Button variant="row" asChild>
        <a href="#applications">Applications</a>
      </Button>
      <Button {...args} />
    </div>
  ),
};
export const Danger: Story = {
  args: {
    variant: "danger",
    children: (
      <>
        <Trash2 className="size-4" aria-hidden />
        Delete application
      </>
    ),
  },
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        <Plus className="size-4" aria-hidden />
        Add application
      </>
    ),
  },
};

export const Sizes: Story = {
  render: ({ onClick }) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={onClick} size="sm">
        Small
      </Button>
      <Button onClick={onClick} size="md">
        Medium
      </Button>
      <Button onClick={onClick} size="lg">
        Large
      </Button>
      <Button onClick={onClick} size="xl">
        Extra large
      </Button>
    </div>
  ),
};

export const Hovered: Story = {
  parameters: { pseudo: { hover: true } },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="brand">
        Brand
      </Button>
      <Button {...args} variant="secondary">
        Secondary
      </Button>
      <Button {...args} variant="tertiary">
        Tertiary
      </Button>
      <Button {...args} variant="danger">
        Danger
      </Button>
      <Button onClick={args.onClick} variant="link">
        Link
      </Button>
    </div>
  ),
};

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button")).toHaveFocus();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const AriaDisabled: Story = { args: { "aria-disabled": true, children: "Saving…" } };

export const LongText: Story = {
  args: { children: "Add an application you applied to through a recruiter last week" },
};

export const AsLink: Story = {
  render: () => (
    <Button asChild variant="secondary">
      <a href="#main">Skip to main content</a>
    </Button>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Skip to main content" })).toHaveClass("btn", "btn-secondary");
  },
};

export const Link: Story = { args: { variant: "link", children: "Show month" } };

export const LinkAsLink: Story = {
  render: () => (
    <Button asChild variant="link" className="text-base">
      <a href="#interviews">
        View all interviews
        <ArrowRight aria-hidden className="size-4" />
      </a>
    </Button>
  ),
};

export const LinkHovered: Story = { args: { variant: "link", children: "Show all notes" }, parameters: { pseudo: { hover: true } } };

export const LinkFocused: Story = {
  args: { variant: "link", children: "Show month" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Show month" })).toHaveFocus();
  },
};

export const Inline: Story = {
  render: () => (
    <p className="m-0 max-w-prose type-meta text-body">
      By continuing, you agree to our{" "}
      <Button asChild variant="inline">
        <a href="#terms">Terms</a>
      </Button>{" "}
      and acknowledge our{" "}
      <Button asChild variant="inline">
        <a href="#privacy">Privacy Policy</a>
      </Button>
      .
    </p>
  ),
};

export const InlineHovered: Story = { ...Inline, parameters: { pseudo: { hover: true } } };

export const InlineFocused: Story = {
  ...Inline,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Terms" })).toHaveFocus();
  },
};

export const Muted: Story = {
  render: () => (
    <p className="m-0 type-meta text-body">
      © 2026 Wisam Zaghal ·{" "}
      <Button asChild variant="muted">
        <a href="#license">MIT License</a>
      </Button>
    </p>
  ),
};

export const MutedHovered: Story = { ...Muted, parameters: { pseudo: { hover: true } } };

export const MutedFocused: Story = {
  ...Muted,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "MIT License" })).toHaveFocus();
  },
};

export const LinkLongText: Story = {
  args: { variant: "link", children: "Show every interview you’ve had with this company since you first applied" },
  decorators: [(Story) => <div className="max-w-60">{Story()}</div>],
};
