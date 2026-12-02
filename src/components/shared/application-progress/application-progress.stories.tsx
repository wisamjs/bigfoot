import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ApplicationProgress } from "@/components/shared/application-progress/application-progress";

// An application's progress, as the applications list and the journey's Where things stand draw
// it: its group as a coloured pill, then its InterviewStrip.
const done = { completed: true, at: "2026-11-02T15:00:00Z" };
const ahead = { completed: false, at: "2026-12-02T15:00:00Z" };

const meta = {
  component: ApplicationProgress,
  args: { group: "scheduled", label: "Interview scheduled", interviews: [done, ahead], status: "active" },
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof ApplicationProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Column: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Interview scheduled")).toBeVisible();
    await expect(canvas.getByText("1 of 2")).toBeVisible();
  },
};

export const Inline: Story = {
  args: { inline: true },
};

export const Waiting: Story = {
  args: { group: "waiting", label: "Waiting · 13 days", interviews: [done] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Waiting · 13 days")).toBeVisible();
  },
};

export const Applied: Story = {
  args: { group: "applied", label: "Applied · 7 days", interviews: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Applied · 7 days")).toBeVisible();
    await expect(canvas.getByText("Applied · 7 days")).not.toHaveClass("text-fg-warning");
  },
};

export const NoInterviews: Story = {
  args: { group: "applied", label: "Applied", interviews: [], noInterviews: <p className="m-0 text-sm text-body">Applied Nov 18</p> },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Applied Nov 18")).toBeVisible();
  },
};
