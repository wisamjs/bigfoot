import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar/avatar";

// avatars.md: a circle, the image cover-fit, initials on the brand's soft fill without one.

const meta = {
  component: Avatar,
  args: { size: "sm" },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
  render: (args) => (
    <Avatar {...args}>
      <AvatarFallback>AM</AvatarFallback>
    </Avatar>
  ),
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No image: the fallback's initials. */
export const Fallback: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM").closest("[data-slot=avatar]")).toHaveClass("size-8", "rounded-full");
  },
};

/** The larger size. */
export const Medium: Story = {
  args: { size: "md" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM").closest("[data-slot=avatar]")).toHaveClass("size-10");
  },
};

/** An image, shown once it loads; the fallback holds its place until then. */
export const Image: Story = {
  render: (args) => (
    <Avatar {...args}>
      <AvatarImage src="/icon-192.png" alt="" />
      <AvatarFallback>AM</AvatarFallback>
    </Avatar>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector("img")).toHaveClass("object-cover"));
  },
};
