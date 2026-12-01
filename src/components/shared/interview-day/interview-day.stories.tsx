import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { InterviewItem } from "@/components/shared/interview-item/interview-item";
import { InterviewDay, InterviewDays, InterviewDaysSkeleton } from "@/components/shared/interview-day/interview-day";
import { MOBILE, on } from "@/test/pages";

// A day of interviews. Midday, so each tile reads the same day in every time zone.

const href = (id: string) => `/applications/birch/interviews/${id}`;

const meta = {
  component: InterviewDay,
  render: (args) => (
    <InterviewDays>
      <InterviewDay {...args} />
    </InterviewDays>
  ),
  decorators: [(Story) => <div className="max-w-lg rounded-card bg-card py-3">{Story()}</div>],
} satisfies Meta<typeof InterviewDay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Today: Story = {
  args: {
    at: on(0, 12),
    tone: "today",
    children: (
      <>
        <InterviewItem
          href={href("prep")}
          name="Jobber, Interview prep with Eric, today at 12:15 PM"
          overline={<span className="text-tone-blue-fg">12:15 PM</span>}
          title="Interview prep with Eric"
          subtitle="Jobber · Manager, Software Engineering, SP Operations"
        />
        <InterviewItem
          href={href("screen")}
          name="Clio, Screening Interview, today at 4:00 PM"
          overline={<span className="text-tone-blue-fg">4:00 PM</span>}
          title="Screening Interview"
          subtitle="Clio · Engineering Manager"
        />
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Today")).toBeVisible();
    await expect(canvas.getAllByRole("link")).toHaveLength(2);
  },
};

export const AnotherDay: Story = {
  args: {
    at: on(1, 12),
    children: (
      <InterviewItem
        href={href("initial")}
        name="Thomson Reuters, Initial discussion, tomorrow at 11:00 AM"
        overline="11:00 AM"
        title="Initial discussion"
        subtitle="Thomson Reuters · Staff Software Engineer I"
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Today")).not.toBeInTheDocument();
  },
};

export const Past: Story = {
  args: {
    at: on(-3, 12),
    tone: "muted",
    children: (
      <InterviewItem
        href={href("technical")}
        name="Birch Labs, Technical screen, 3 days ago at 12:00 PM"
        overline="12:00 PM"
        title="Technical screen"
        subtitle="Birch Labs · Frontend Engineer"
        past
      />
    ),
  },
};

export const DateTbd: Story = {
  args: {
    at: null,
    children: (
      <>
        <InterviewItem href={href("final")} name="Birch Labs, Round 4 · Final, Date TBD" title="Final" subtitle="Birch Labs · Round 4" />
        <InterviewItem href={href("team")} name="Clio, Round 3 · Team fit, Date TBD" title="Team fit" subtitle="Clio · Round 3" />
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("TBD")).toHaveLength(1);
  },
};

export const ReadOnly: Story = {
  args: {
    at: on(2, 12),
    children: <InterviewItem overline="11:00 AM" title="Initial discussion" subtitle="Thomson Reuters · Staff Software Engineer I" />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Phone: Story = { ...MOBILE, args: Today.args };

export const Loading: Story = {
  args: Today.args,
  render: () => <InterviewDaysSkeleton days={3} />,
};
