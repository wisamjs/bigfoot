import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CircleCheck, Eye, Info, TriangleAlert } from "lucide-react";
import { expect } from "storybook/test";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert/alert";

// alerts.md: an icon, then a heading and body, in a variant's fill, border, and text.

const meta = {
  component: Alert,
  args: { variant: "brand", layout: "box" },
  argTypes: {
    variant: { control: "inline-radio", options: ["brand", "success", "danger", "warning", "neutral"] },
    layout: { control: "inline-radio", options: ["box", "inset", "banner"] },
  },
  render: (args) => (
    <Alert {...args}>
      <Info aria-hidden />
      <AlertDescription>
        <AlertTitle>Heads up</AlertTitle>
        <p>Your share link stops working in three days.</p>
      </AlertDescription>
    </Alert>
  ),
  decorators: [(Story) => <div className="max-w-lg">{Story()}</div>],
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Brand: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Heads up")).toBeVisible();
  },
};

export const Success: Story = {
  args: { variant: "success", role: "status" },
  render: (args) => (
    <Alert {...args}>
      <CircleCheck aria-hidden />
      <AlertDescription>
        <AlertTitle>Your account is deleted</AlertTitle>
        <p>Your account and all of your applications are gone, and you’re signed out. Thanks for using Bigfoot.</p>
      </AlertDescription>
    </Alert>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Your account is deleted");
  },
};

export const Danger: Story = {
  args: { variant: "danger" },
  render: (args) => (
    <Alert {...args}>
      <TriangleAlert aria-hidden />
      <AlertDescription>
        <p>Couldn’t reach Bigfoot’s server. Try again.</p>
      </AlertDescription>
    </Alert>
  ),
};

export const Warning: Story = { args: { variant: "warning" } };

export const TitleAsHeading: Story = {
  args: { variant: "warning" },
  render: (args) => (
    <Alert {...args}>
      <TriangleAlert aria-hidden />
      <div className="flex flex-col gap-2">
        <AlertTitle asChild>
          <h2>Nothing booked after Dec 12</h2>
        </AlertTitle>
        <AlertDescription>
          <p>You usually get a first interview 9 days after applying.</p>
        </AlertDescription>
      </div>
    </Alert>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Nothing booked after Dec 12" })).toBeVisible();
  },
};

export const NeutralInset: Story = {
  args: { variant: "neutral", layout: "inset" },
  render: (args) => (
    <div className="rounded-card bg-card p-5">
      <Alert {...args}>
        <Info aria-hidden />
        <AlertDescription>
          <p>
            <strong className="font-semibold text-heading">What this is:</strong> A conversation about the work itself.
          </p>
        </AlertDescription>
      </Alert>
    </div>
  ),
};

export const Banner: Story = {
  args: { layout: "banner" },
  parameters: { layout: "fullscreen" },
  render: (args) => (
    <Alert {...args} asChild className="block">
      <aside aria-label="Preview">
        <p className="m-0 flex items-center gap-2 px-4 py-2 font-medium">
          <Eye className="size-4 shrink-0" aria-hidden />
          This is what your viewers see.
        </p>
      </aside>
    </Alert>
  ),
  decorators: [],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("complementary", { name: "Preview" })).toHaveAttribute("data-slot", "alert");
  },
};

export const LongText: Story = {
  render: (args) => (
    <Alert {...args}>
      <Info aria-hidden />
      <AlertDescription>
        <AlertTitle>Heads up</AlertTitle>
        <p>{"Your share link stops working in three days, so anyone you sent it to will need a new one. ".repeat(3)}</p>
      </AlertDescription>
    </Alert>
  ),
};
