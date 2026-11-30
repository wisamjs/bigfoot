import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui";
import { AddInterviewLink } from "@/features/applications";
import { getUpcoming } from "@/lib/applications";
import { applications, NOW, tilth } from "@/test/pages";
import { UpcomingInterviews, UpcomingInterviewsSkeleton } from "@/features/interviews/upcoming-interviews/upcoming-interviews";

// Home's interviews card (BIG-269): the interviews booked after the next up card's, then "View all
// interviews". Every story runs at the Pages stories' fixed today, so the next up card's interview
// is this afternoon.

const upcoming = getUpcoming(applications);

const meta = {
  component: UpcomingInterviews,
  args: { upcoming, waiting: 0 },
  parameters: { now: NOW.toISOString(), nextjs: { navigation: { pathname: "/home" } } },
  // As on Home: inside the interviews card, at the card's width beside the next up card.
  decorators: [
    (Story) => (
      <div className="max-w-[23.75rem]">
        <Card edge="brand" asChild>
          <section aria-labelledby="interviews-title" className="flex min-w-0 flex-col overflow-hidden">
            <CardHeader>
              <CardTitle id="interviews-title">Interviews</CardTitle>
              <CardAction>
                <AddInterviewLink place="card" />
              </CardAction>
            </CardHeader>
            <Story />
          </section>
        </Card>
      </div>
    ),
  ],
} satisfies Meta<typeof UpcomingInterviews>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The three interviews after the next up card's, soonest first, each opening its interview page. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const rows = await canvas.findAllByRole("link", { name: /^Open interview: / });
    await expect(rows).toHaveLength(3);
    await expect(canvas.queryByText("Tilth Agritech", { exact: false })).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "View all interviews" })).toHaveAttribute("href", "/interviews");
  },
};

/** Only the next up card's interview: nothing else to list. */
export const NextUpOnly: Story = {
  args: { upcoming: getUpcoming([tilth]) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing else booked yet.")).toBeVisible();
  },
};

/** Nothing upcoming and nothing waiting: all quiet in the woods. */
export const Empty: Story = { args: { upcoming: [] } };

/** Nothing upcoming, with applications waiting to hear back. */
export const Waiting: Story = {
  args: { upcoming: [], waiting: 3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "No upcoming interviews" })).toBeVisible();
  },
};

/** On a phone: each interview's time under its tile, toned as on desktop (BIG-267), and the link at the foot. */
export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const [first] = await canvas.findAllByRole("listitem");
    await expect(within(first).getByText("Nov")).toBeInTheDocument();
    await expect(canvas.queryByText(/^(Today|Tomorrow|In \d+ days)$/)).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "View all interviews" })).toBeVisible();
  },
};

/** While Home loads: three rows and the link's place, in skeleton shapes. */
export const Loading: Story = { render: () => <UpcomingInterviewsSkeleton /> };
