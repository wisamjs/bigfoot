import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { DotList } from "@/components/ui/dot-list/dot-list";

const meta = {
  component: DotList,
  args: { parts: { company: "Notion", role: "Full-stack Engineer", when: "Fri, Nov 20 · 11:00 AM" } },
  decorators: [(Story) => <p className="m-0 max-w-sm text-base text-body">{Story()}</p>],
} satisfies Meta<typeof DotList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A missing part leaves out its dot too, so the line never ends with one. */
export const MissingPart: Story = {
  args: { parts: { company: "Notion", role: "Full-stack Engineer", when: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Notion · Full-stack Engineer")).toBeInTheDocument();
  },
};

/** Long parts wrap inside their line's width. */
export const Wrapping: Story = {
  args: { parts: { company: "Tilth Agritech Cooperative", role: "Senior Full-stack Engineer, Platform", when: "Wed, Dec 2 · 1:30 PM" } },
};
