import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { Avatar } from "@/components/shared/avatar/avatar";
import { user } from "@/test/pages";

// The job seeker's avatar, as the header's menus and the Account page draw it, on the design
// system's Avatar: Google's photo, or their initials on the brand's soft fill while it loads or when
// there is none. Decorative either way.
const meta = {
  component: Avatar,
  args: { name: user.name, size: "sm" },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No photo: the first letters of the first and last names, hidden from screen readers. */
export const Initials: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM").closest("[data-slot=avatar]")).toHaveAttribute("aria-hidden", "true");
  },
};

/** The Account page's larger size. */
export const Medium: Story = {
  args: { size: "md" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("AM").closest("[data-slot=avatar]")).toHaveClass("size-10");
  },
};

/** One name only: one letter. */
export const OneName: Story = {
  args: { name: "Cher" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("C")).toBeVisible();
  },
};

/** No name, as on a share link made before Bigfoot stored names (BIG-329): a person icon in place of initials. */
export const NoName: Story = {
  args: { name: null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-slot=avatar] svg")).toBeVisible();
  },
};

/** A photo: cover-fit in a circle, with an empty alt, as the name is written beside it. The initials show until it loads. */
export const Photo: Story = {
  args: { image: "/icon-192.png" },
  play: async ({ canvasElement }) => {
    const image = await waitFor(() => {
      const found = canvasElement.querySelector("img");
      if (!found) throw new Error("The photo hasn't loaded yet");
      return found;
    });
    await expect(image).toHaveAttribute("alt", "");
    await expect(image).toHaveClass("object-cover");
    await expect(image.closest("[data-slot=avatar]")).toHaveClass("rounded-full");
  },
};
