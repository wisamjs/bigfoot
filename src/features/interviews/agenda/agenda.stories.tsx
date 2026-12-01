import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Card } from "@/components/ui";
import { getCompleted, getUnscheduled, getUpcoming } from "@/lib/applications";
import { applications, MOBILE, NOW, on, unscheduledApplications } from "@/test/pages";
import { AgendaDays, AgendaGroup, AgendaGroupSkeleton, NothingScheduled, UnscheduledDay } from "@/features/interviews/agenda/agenda";

// Every story runs at the Pages stories' fixed today (src/test/pages.ts).

const meta = {
  title: "Interviews/Agenda",
  component: AgendaGroup,
  decorators: [
    (Story) => (
      <Card className="max-w-2xl pb-1">
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof AgendaGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const upcoming = getUpcoming(applications).slice(0, 4);

/** Three of them moved to today at 12:15 and 4:00, and tomorrow at 11:00. */
const todayAndTomorrow = [on(0, 12, 15), on(0, 16), on(1, 11)].map((at, n) => ({
  ...upcoming[n],
  interview: { ...upcoming[n].interview, at },
}));

export const Upcoming: Story = {
  args: {
    id: "agenda-upcoming",
    title: "Coming up",
    count: upcoming.length,
    ruled: false,
    level: 2,
    children: <AgendaDays items={upcoming} now={NOW} />,
  },
  play: async ({ canvas }) => {
    const group = canvas.getByRole("region", { name: "Coming up" });
    await expect(within(group).getAllByRole("link")).toHaveLength(upcoming.length);
    await expect(within(group).getByText(`${upcoming.length} interviews`)).toBeVisible();
  },
};

export const Today: Story = {
  args: {
    id: "agenda-today",
    title: "Coming up",
    count: 3,
    ruled: false,
    level: 2,
    children: <AgendaDays items={todayAndTomorrow} now={NOW} />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Today")).toBeVisible();
    await expect(canvas.getAllByRole("link")).toHaveLength(3);
  },
};

const completed = getCompleted(applications).slice(0, 3);

export const Completed: Story = {
  args: {
    id: "agenda-completed",
    title: "Completed",
    count: completed.length,
    children: <AgendaDays items={completed} now={NOW} />,
  },
};

export const UpcomingPhone: Story = {
  ...MOBILE,
  args: { ...Upcoming.args, id: "agenda-phone" },
};

const unscheduled = getUnscheduled(unscheduledApplications);

export const DateTbd: Story = {
  args: {
    id: "agenda-tbd",
    title: "Date TBD",
    count: unscheduled.length,
    children: <UnscheduledDay items={unscheduled} />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("link")[0]).toHaveAccessibleName(/, Date TBD$/);
    await expect(canvas.getAllByText("TBD")).toHaveLength(1);
  },
};

export const NothingScheduledWaiting: Story = {
  args: Upcoming.args,
  render: () => <NothingScheduled waiting={2} waitingTitle="No upcoming interviews" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No upcoming interviews" })).toBeVisible();
    await expect(canvas.getByText(/2 applications are waiting to hear back/)).toBeVisible();
  },
};

export const NothingScheduledQuiet: Story = {
  args: Upcoming.args,
  render: () => <NothingScheduled waiting={0} waitingTitle="No upcoming interviews" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "All quiet in the woods" })).toBeVisible();
  },
};

export const Loading: Story = {
  args: Upcoming.args,
  render: () => <AgendaGroupSkeleton days={4} />,
};
