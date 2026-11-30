import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Separator } from "@/components/ui/separator/separator";

const meta = {
  component: Separator,
  render: (args) => (
    <div className="flex max-w-sm flex-col gap-4">
      <p className="m-0 text-sm text-heading">Paste a link</p>
      <Separator {...args} />
      <p className="m-0 text-sm text-heading">Type the details</p>
    </div>
  ),
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A 1px rule in the line colour, hidden from screen readers. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("separator")).not.toBeInTheDocument();
  },
};

/** Split by a word: the "or" between two ways to fill in a form, which screen readers read. */
export const WithLabel: Story = {
  args: { label: "or" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("or")).toBeVisible();
  },
};

export const WithLabelDark: Story = { ...WithLabel, globals: { theme: "dark" } };
