import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { getCalendarInterviews, getCompleted, getStats, getUnscheduled, getUpcoming } from "@/lib/applications";
import { DESKTOP, MOBILE, unscheduledApplications } from "@/test/pages";
import { InterviewLists, InterviewListsSkeleton } from "@/features/interviews/interview-lists/interview-lists";

// The interviews page's body (BIG-308): the Show switch, the list it picks, and the month
// calendar. The Pages/Interviews stories show it in the whole page.

const meta = {
  title: "Interviews/InterviewLists",
  component: InterviewLists,
  args: {
    upcoming: getUpcoming(unscheduledApplications),
    unscheduled: getUnscheduled(unscheduledApplications),
    completed: getCompleted(unscheduledApplications),
    calendar: getCalendarInterviews(unscheduledApplications),
    waiting: getStats(unscheduledApplications).waiting,
  },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/interviews" } } },
} satisfies Meta<typeof InterviewLists>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Coming up, then Date TBD, beside the calendar, with each list's count in the switch. */
export const ComingUp: Story = {
  ...DESKTOP,
  play: async ({ canvas, args }) => {
    const show = canvas.getByRole("radiogroup", { name: "Show" });
    const comingUp = within(show).getByRole("radio", { name: `Coming up ${args.upcoming.length + args.unscheduled.length}` });
    await expect(comingUp).toBeChecked();
    await expect(await canvas.findByRole("region", { name: "Date TBD" })).toBeVisible();
  },
};

/** On a phone: the calendar's week row first, then the list. */
export const ComingUpPhone: Story = { ...MOBILE };

/** Opened at `?show=completed`. */
export const Completed: Story = {
  ...DESKTOP,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/interviews", query: { show: "completed" } } } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "Completed" })).toBeVisible();
  },
};

/** Nothing ahead, with applications waiting to hear back. */
export const NothingAhead: Story = {
  ...DESKTOP,
  args: { upcoming: [], unscheduled: [], completed: [], calendar: [], waiting: 2 },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 2, name: "No upcoming interviews" })).toBeVisible();
  },
};

/** While the page loads. */
export const Loading: Story = { ...DESKTOP, render: () => <InterviewListsSkeleton /> };
