import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen } from "storybook/test";
import { ApplicationNext, ApplicationNextLine, type NextInterview } from "@/components/shared/application-next/application-next";
import { on } from "@/test/pages";

// Next, as the applications list and the journey's Where things stand draw it, at the stories'
// fixed today (Wednesday 18 November, 9:30).

const tomorrow: NextInterview = { title: "Hiring manager", category: "hiring_manager", at: on(1, 14) };
const later: NextInterview = { title: "Technical screen", category: "technical", at: on(7, 11) };
const tbd: NextInterview = { title: "Panel", category: "technical", at: null };

const meta = {
  component: ApplicationNext,
  args: { upcoming: [tomorrow, later], row: "link" },
  decorators: [(Story) => <div className="max-w-xs rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof ApplicationNext>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Linked: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Hiring manager")).toBeVisible();
    await expect(canvas.getByText("Tomorrow · 2:00 PM")).toHaveClass("text-fg-brand");
    await expect(canvas.getByText("+1 later")).toBeVisible();
  },
};

export const NotLinked: Story = {
  args: { row: "plain" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Tomorrow · 2:00 PM")).not.toHaveClass("text-fg-brand");
  },
};

export const Picture: Story = {
  args: { row: "picture" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
    await expect(canvas.getByText("Tomorrow · 2:00 PM")).toHaveClass("text-fg-brand");
  },
};

export const Later: Story = { args: { upcoming: [later] } };

export const Unscheduled: Story = {
  args: { upcoming: [tbd] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Date TBD")).not.toBeInTheDocument();
  },
};

export const Cause: Story = {
  args: { upcoming: [], closed: { outcome: "no_offer", cause: "rejected" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Rejected")).toBeVisible();
  },
};

export const NoOffer: Story = {
  args: { upcoming: [], closed: { outcome: "no_offer", cause: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No offer")).toBeVisible();
  },
};

export const Empty: Story = { args: { upcoming: [] } };

export const TooltipOpen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.pointer({ keys: "[TouchA]", target: canvas.getByRole("button") });
    await expect(await screen.findByText(/^Hiring manager · .* PM\sTechnical screen · Technical · /)).toBeVisible();
    await expect(screen.getByRole("tooltip")).toHaveTextContent(/^Hiring manager, .*; Technical screen, Technical, /);
  },
};

export const Line: Story = {
  render: (args) => <ApplicationNextLine {...args} />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("tomorrow 2:00 PM")).toBeVisible();
  },
};

export const LineEmpty: Story = {
  args: { upcoming: [], empty: <p className="m-0 text-sm text-body">Nothing booked yet</p> },
  render: (args) => <ApplicationNextLine {...args} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing booked yet")).toBeVisible();
  },
};

export const LongText: Story = {
  args: { upcoming: [{ ...tomorrow, title: "Final round with the VP of Engineering and two senior staff engineers" }] },
};
