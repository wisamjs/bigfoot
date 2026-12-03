import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { applications, fewHeardBack, ghostedApplications } from "@/test/pages";
import { ApplicationsSummary } from "@/features/applications/applications-summary/applications-summary";

// The applications page's summary line: its counts, how many are Ghosted when any are, and a link to
// Reports.

const meta = {
  component: ApplicationsSummary,
  args: { applications: ghostedApplications },
} satisfies Meta<typeof ApplicationsSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithGhosted: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("6 Active · 1 ghosted · 1 Offer · 2 Closed · Reports");
    await expect(canvas.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/reports");
  },
};

export const NoneGhosted: Story = {
  args: { applications },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("5 Active · 1 Offer · 2 Closed · Reports");
  },
};

export const FewHeardBack: Story = {
  args: { applications: fewHeardBack },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("3 Active · 1 ghosted · Reports");
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const lines = ["6 Active", "1 ghosted", "1 Offer", "2 Closed"].map((text) => canvas.getByText(text).getClientRects().length);
    await expect(lines).toEqual([1, 1, 1, 1]);
  },
};
