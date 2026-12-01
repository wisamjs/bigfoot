import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { expectBigfootClear } from "@/test/art";
import { DESKTOP, journey, MOBILE, NOW, PAGE, user } from "@/test/pages";
import { JourneyPreview } from "@/features/journey/journey-preview/journey-preview";

// The job seeker's own preview of their journey, whole, as /account/journey-preview renders it
// (BIG-198), at a laptop's width and a phone's: a viewer's page under the preview banner, no Lock.
// "Today" is fixed (src/test/pages.ts).

const meta = {
  title: "Pages/Journey preview",
  component: JourneyPreview,
  args: { journey: { ...journey, shared_by: null }, sharedBy: user.name, now: NOW },
  ...PAGE,
} satisfies Meta<typeof JourneyPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The Bigfoot family right of the heading, as a viewer sees it (BIG-229), smaller on a phone (BIG-232). */
const withBigfoot = (story: Story): Story => ({
  ...story,
  play: async (context) => {
    await story.play?.(context);
    await expectBigfootClear(context.canvasElement, "bigfoot-family");
  },
});

/** Alex's journey as their viewers see it, with the way back to Account and no Lock. */
const preview: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("This is what your viewers see.")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    await expect(canvas.getByRole("heading", { level: 1, name: "Alex’s journey" })).toBeVisible();
    // The header's menu, the avatar's or the phone's three lines (BIG-329): the share info and Dark mode, no Lock.
    const phone = canvas.queryByRole("button", { name: "Menu" });
    await userEvent.click(phone ?? canvas.getByRole("button", { name: "Journey menu, shared by Alex Morgan" }));
    const menu = await screen.findByRole(phone ? "dialog" : "menu");
    await expect(within(menu).getByText("Shared by Alex Morgan")).toBeVisible();
    await expect(within(menu).getByText("Dark mode")).toBeVisible();
    await expect(within(menu).queryByText("Lock")).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole(phone ? "dialog" : "menu")).not.toBeInTheDocument());
  },
};
export const PreviewDesktop: Story = { ...withBigfoot(preview), ...DESKTOP };
export const PreviewMobile: Story = { ...withBigfoot(preview), ...MOBILE };

/** Nothing to show yet: the same empty journey a viewer would see. */
const nothing: Story = {
  args: { journey: { shared_by: null, applications: [], other_completed_interviews: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No applications in progress right now.")).toBeVisible();
  },
};
export const NothingInProgressDesktop: Story = { ...withBigfoot(nothing), ...DESKTOP };
export const NothingInProgressMobile: Story = { ...withBigfoot(nothing), ...MOBILE };
