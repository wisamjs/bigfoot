import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { EmptyAddApplicationLink } from "@/components/shared/empty-add-application-link/empty-add-application-link";
import { ADD_APPLICATION_HREF, SAVE_POSTING_HREF } from "@/lib/routes";

const meta = {
  component: EmptyAddApplicationLink,
} satisfies Meta<typeof EmptyAddApplicationLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AddApplication: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Add application" })).toHaveAttribute("href", ADD_APPLICATION_HREF);
  },
};

export const OwnLabel: Story = {
  args: { children: "Add your first application" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toHaveAttribute("href", ADD_APPLICATION_HREF);
  },
};

export const SavePosting: Story = {
  args: { saves: "posting" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Save posting" })).toHaveAttribute("href", SAVE_POSTING_HREF);
  },
};

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Add application" })).toHaveFocus();
  },
};

export const Phone: Story = {
  args: { children: "Add your first application" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    // Its full label at every width.
    await expect(canvas.getByText("Add your first application")).toBeVisible();
  },
};
