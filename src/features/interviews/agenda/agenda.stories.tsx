import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Card } from "@/components/ui";
import { getCompleted, getUnscheduled, getUpcoming } from "@/lib/applications";
import { applications, MOBILE, NOW, unscheduledApplications } from "@/test/pages";
import { AgendaGroup, AgendaGroupSkeleton, AgendaItem, NothingScheduled, UnscheduledItem } from "@/features/interviews/agenda/agenda";

// The agenda's parts (BIG-308), as Home's interviews card and the interviews page list
// interviews: a group under its heading and count, its rows, and the empty states. Every story runs
// at the Pages stories' fixed today (src/test/pages.ts).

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

/** Upcoming interviews, the weekday on each tile, as under Home's "Next 2 weeks". */
export const Upcoming: Story = {
  args: {
    id: "agenda-upcoming",
    title: "Next 2 weeks",
    count: upcoming.length,
    children: upcoming.map((item) => <AgendaItem key={item.interview.id} item={item} now={NOW} phone={false} />),
  },
  play: async ({ canvas }) => {
    const group = canvas.getByRole("region", { name: "Next 2 weeks" });
    await expect(within(group).getAllByRole("link")).toHaveLength(upcoming.length);
    await expect(within(group).getByText(`${upcoming.length} interviews`)).toBeVisible();
  },
};

/** The month on each tile, as the interviews page's lists show it: they run over months. */
export const MonthOnTiles: Story = {
  args: {
    id: "agenda-month",
    title: "Coming up",
    count: upcoming.length,
    ruled: false,
    level: 2,
    children: upcoming.map((item) => <AgendaItem key={item.interview.id} item={item} now={NOW} phone={false} wideLabel="month" />),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Coming up" })).toBeVisible();
  },
};

const completed = getCompleted(applications).slice(0, 3);

/** Completed interviews: muted tiles and titles. */
export const Completed: Story = {
  args: {
    id: "agenda-completed",
    title: "Completed",
    count: completed.length,
    children: completed.map((item) => <AgendaItem key={item.interview.id} item={item} now={NOW} phone={false} wideLabel="month" />),
  },
};

/** On a phone: the time under each tile, and the company alone under the title (BIG-195, BIG-267). */
export const UpcomingPhone: Story = {
  ...MOBILE,
  args: {
    id: "agenda-phone",
    title: "Next 2 weeks",
    count: upcoming.length,
    children: upcoming.map((item) => <AgendaItem key={item.interview.id} item={item} now={NOW} phone />),
  },
};

const unscheduled = getUnscheduled(unscheduledApplications);

/** Unscheduled interviews under Date TBD (BIG-221): the TBD tile, the company and round number. */
export const DateTbd: Story = {
  args: {
    id: "agenda-tbd",
    title: "Date TBD",
    count: unscheduled.length,
    children: unscheduled.map((item) => <UnscheduledItem key={item.interview.id} item={item} />),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("link")[0]).toHaveAccessibleName(/, Date TBD$/);
  },
};

/** Nothing ahead, with applications waiting to hear back: Bigfoot checks the time. */
export const NothingScheduledWaiting: Story = {
  args: Upcoming.args,
  render: () => <NothingScheduled waiting={2} waitingTitle="No upcoming interviews" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No upcoming interviews" })).toBeVisible();
    await expect(canvas.getByText(/2 applications are waiting to hear back/)).toBeVisible();
  },
};

/** Nothing ahead and nobody waiting: all is quiet. */
export const NothingScheduledQuiet: Story = {
  args: Upcoming.args,
  render: () => <NothingScheduled waiting={0} waitingTitle="No upcoming interviews" />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "All quiet in the woods" })).toBeVisible();
  },
};

/** A group while it waits for the browser. */
export const Loading: Story = {
  args: Upcoming.args,
  render: () => <AgendaGroupSkeleton rows={4} />,
};
