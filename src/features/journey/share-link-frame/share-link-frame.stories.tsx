import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { PeekOverBigfoot } from "@/components/shared";
import { NARROW } from "@/test/pages";
import { ShareLinkFrame } from "@/features/journey/share-link-frame/share-link-frame";

// The frame of a share link's pages before the journey, around a card's text.

const meta = {
  component: ShareLinkFrame,
  args: {
    children: (
      <>
        <h1 className="m-0 type-page-title text-heading">This link isn’t active</h1>
        <p className="m-0 mt-2 text-body">Ask the person who sent it for a new one.</p>
      </>
    ),
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ShareLinkFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "This link isn’t active" })).toBeVisible();
    await expect(canvas.getByText("Private, view-only link")).toBeVisible();
    // A viewer has no account here, so the wordmark isn't a link home.
    await expect(within(canvasElement.querySelector("header")!).queryByRole("link")).not.toBeInTheDocument();
  },
};

export const WithArt: Story = {
  ...NARROW,
  args: { art: <PeekOverBigfoot className="pointer-events-none absolute right-6 bottom-full h-auto w-24" /> },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('img[src*="bigfoot-peek-over"]')).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
