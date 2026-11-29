import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Input } from "@/components/ui/input/input";
import { Label } from "@/components/ui/label/label";

const meta = {
  component: Label,
  args: { htmlFor: "title", children: "Title" },
  render: (args) => (
    <div className="max-w-sm">
      <Label {...args} className="mb-2" />
      <Input id="title" defaultValue="Senior Engineer" />
    </div>
  ),
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Above its field: 14px, medium weight, in the heading colour. Clicking it focuses the field. */
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Title"));
    await expect(canvas.getByRole("textbox", { name: "Title" })).toHaveFocus();
  },
};

export const LongText: Story = {
  args: { children: "Where did you first hear about this role, and who referred you to the hiring team?" },
};
