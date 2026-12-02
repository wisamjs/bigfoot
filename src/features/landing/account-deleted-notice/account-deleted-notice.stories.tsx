import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { NARROW } from "@/test/pages";
import { AccountDeletedNotice } from "@/features/landing/account-deleted-notice/account-deleted-notice";

// The landing page's notice after a job seeker deletes their account. It's an async server
// component, so a loader awaits it and the story renders what it returned.

const meta = {
  component: AccountDeletedNotice,
  args: { searchParams: Promise.resolve({ account: "deleted" }) },
  loaders: [async ({ args }) => ({ notice: await AccountDeletedNotice(args) })],
  render: (_, { loaded }) => loaded.notice,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AccountDeletedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Deleted: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Your account is deleted");
    await expect(canvas.getByText(/you’re signed out/)).toBeVisible();
  },
};

export const DeletedPhone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("status")).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const NotDeleted: Story = {
  args: { searchParams: Promise.resolve({}) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("status")).not.toBeInTheDocument();
  },
};
