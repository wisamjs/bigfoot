import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { expect, fn } from "storybook/test";
import { Button } from "@/components/ui/button/button";

const meta = {
  component: Button,
  args: { children: "Add application", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["brand", "secondary", "tertiary", "danger", "link", "row"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg", "xl"] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Brand: Story = {};
export const Secondary: Story = { args: { variant: "secondary", children: "Cancel" } };
export const Tertiary: Story = { args: { variant: "tertiary", children: "Show done" } };

/** The phone menu's rows: full width, large, a rule under each, as a link (`asChild`) or a button. */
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

/** Every variant under the pointer (storybook-addon-pseudo-states forces :hover). */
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

/** Focused from the keyboard: the 4px line-brand-subtle ring. */
export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button")).toHaveFocus();
  },
};

/** Faded, and refuses clicks. */
export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

/** Looks disabled but keeps focus: a submit button while its form is pending. */
export const AriaDisabled: Story = { args: { "aria-disabled": true, children: "Saving…" } };

/** A button never wraps its label; long labels widen it. */
export const LongText: Story = {
  args: { children: "Add an application you applied to through a recruiter last week" },
};

/** `asChild` gives its one child the look instead, such as a Next.js <Link> or the skip link's <a>. */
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

/**
 * A CTA link (buttons.md's Action Hierarchy): the least important action in a group, such as Show
 * month or Show all notes. Brand, underlined, the size of the text around it, and 44px to touch.
 */
export const Link: Story = { args: { variant: "link", children: "Show month" } };

/** A link-styled Next.js <Link>, with an arrow as it goes somewhere: Home's View all interviews. */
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

/** Darker brand under the pointer. */
export const LinkHovered: Story = { args: { variant: "link", children: "Show all notes" }, parameters: { pseudo: { hover: true } } };

/** Focused from the keyboard: the 2px brand outline. */
export const LinkFocused: Story = {
  args: { variant: "link", children: "Show month" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Show month" })).toHaveFocus();
  },
};

/** A long link wraps, unlike a button. */
export const LinkLongText: Story = {
  args: { variant: "link", children: "Show every interview you’ve had with this company since you first applied" },
  decorators: [(Story) => <div className="max-w-60">{Story()}</div>],
};
