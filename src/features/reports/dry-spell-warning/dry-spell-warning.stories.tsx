import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { DrySpellWarning } from "@/features/reports/dry-spell-warning/dry-spell-warning";

// The Now tab's warning, given its days as worked out from the applications (src/lib/reports.ts).

const meta = {
  component: DrySpellWarning,
  args: {
    drySpell: { lastBooked: new Date(2026, 11, 12), firstInterview: 9, fillsWeekOf: new Date(2026, 11, 14) },
    postings: 6,
  },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof DrySpellWarning>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Warning: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Nothing booked after Dec 12" })).toBeVisible();
    await expect(
      canvas.getByText("You usually get a first interview 9 days after applying. What you send this week fills the week of Dec 14."),
    ).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Open your 6 saved postings" })).toHaveAttribute("href", "/postings");
  },
};

export const NothingBookedNoHistory: Story = {
  args: { drySpell: { lastBooked: null, firstInterview: null, fillsWeekOf: null }, postings: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Nothing booked" })).toBeVisible();
    await expect(canvas.queryByText(/You usually get/)).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
  },
};

export const OnePosting: Story = {
  args: { postings: 1 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link", { name: "Open your 1 saved posting" })).toBeVisible();
  },
};

export const Narrow: Story = {
  ...Warning,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async (context) => {
    await Warning.play!(context);
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const Dark: Story = { ...Warning, globals: { theme: "dark" } };
