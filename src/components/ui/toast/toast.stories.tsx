import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { showToast, Toast, Toaster } from "@/components/ui/toast/toast";

const meta = {
  component: Toast,
  args: {
    title: "Added Northwind Labs",
    description: "Frontend Engineer",
    action: (
      <Button variant="secondary" size="sm">
        Open
      </Button>
    ),
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dark: Story = { globals: { theme: "dark" } };

export const Light: Story = { globals: { theme: "light" } };

/** A role just shortlisted from Add to shortlist (BIG-286). */
export const Shortlisted: Story = { args: { title: "Shortlisted Northwind Labs" } };

/** Just a title, with nothing to act on. */
export const TitleOnly: Story = { args: { description: undefined, action: undefined } };

/** A long company and title wrap instead of being cut off (mobile.md rule 2). */
export const LongText: Story = {
  args: {
    title: "Added Northern Lights Software Engineering Co-operative of British Columbia",
    description: "Senior Staff Frontend Platform Engineer, Design Systems and Accessibility",
  },
};

/** Shown in the page's Toaster, which announces it to screen readers. */
export const InToaster: Story = {
  render: (args) => (
    <>
      <Toaster />
      <Button variant="secondary" onClick={() => showToast(args)}>
        Show toast
      </Button>
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show toast" }));
    await expect(await screen.findByText("Added Northwind Labs")).toBeVisible();
    await expect(screen.getByRole("region", { name: /Notifications/ })).toBeInTheDocument();
  },
};
