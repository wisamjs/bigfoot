import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Avatar } from "@/components/shared/avatar/avatar";
import { user } from "@/test/pages";

// The job seeker's avatar, as the header's account menu and the Account page draw it: Google's
// photo, or their initials on the brand's soft fill when there is none. Decorative either way.
const meta = {
  component: Avatar,
  args: { user, size: "sm" },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No photo: the first letters of the first and last names, hidden from screen readers. */
export const Initials: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM")).toHaveAttribute("aria-hidden", "true");
  },
};

/** The Account page's larger size. */
export const Medium: Story = {
  args: { size: "md" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM")).toHaveClass("size-10");
  },
};

/** One name only: one letter. */
export const OneName: Story = {
  args: { user: { ...user, name: "Cher", firstName: "Cher" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("C")).toBeVisible();
  },
};

/** A photo: a circle with an empty alt, as the name is written beside it. */
export const Photo: Story = {
  args: { user: { ...user, image: "/icon-192.png" } },
  play: async ({ canvasElement }) => {
    const image = canvasElement.querySelector("img");
    await expect(image).toHaveAttribute("alt", "");
    await expect(image).toHaveClass("rounded-full");
  },
};
