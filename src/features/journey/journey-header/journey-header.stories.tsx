import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { lockAction } from "@/app/journey/[id]/actions";
import { NARROW, SHARE_LINK_ID } from "@/test/pages";
import { JourneyHeader } from "@/features/journey/journey-header/journey-header";

// The journey's header, for a viewer. Lock is mocked (src/app/journey/[id]/__mocks__/actions.ts).

const meta = {
  component: JourneyHeader,
  args: { id: SHARE_LINK_ID, sharedBy: "Alex Morgan" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof JourneyHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SharedBy: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Journey menu, shared by Alex Morgan" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByText("View only")).toBeVisible();
    await expect(within(menu).getByText("Shared by Alex Morgan")).toBeVisible();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Lock" }));
    await waitFor(() => expect(lockAction).toHaveBeenCalledWith(SHARE_LINK_ID));
  },
};

export const NoName: Story = {
  args: { sharedBy: null },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Journey menu" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).getByText("View only")).toBeVisible();
    await expect(within(menu).queryByText(/^Shared by/)).not.toBeInTheDocument();
  },
};

export const Preview: Story = {
  args: { id: undefined },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Journey menu, shared by Alex Morgan" }));
    const menu = await screen.findByRole("menu");
    await expect(within(menu).queryByRole("menuitem", { name: "Lock" })).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Menu" }));
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    await expect(within(menu).getByText("Shared by Alex Morgan")).toBeVisible();
    await expect(within(menu).getByRole("button", { name: "Lock" })).toBeVisible();
  },
};
