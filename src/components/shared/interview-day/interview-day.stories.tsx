import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect } from "storybook/test";
import { InterviewItem } from "@/components/shared/interview-item/interview-item";
import { InterviewDay, InterviewDays, InterviewDaysSkeleton } from "@/components/shared/interview-day/interview-day";
import { MOBILE, on } from "@/test/pages";

// Midday, so each tile reads the same day in every time zone. The props are a union (a date,
// Unscheduled, or Cancelled), so each story renders its own day rather than taking args.

const href = (id: string) => `/applications/birch/interviews/${id}`;

type Day = ComponentProps<typeof InterviewDay>;

/** The story's day, in a list of days that runs to the card's edges. */
function day(props: Day) {
  return function Day() {
    return (
      <InterviewDays>
        <InterviewDay {...props} />
      </InterviewDays>
    );
  };
}

const meta = {
  component: InterviewDay,
  decorators: [(Story) => <div className="max-w-lg rounded-card bg-card py-3">{Story()}</div>],
} satisfies Meta<typeof InterviewDay>;

export default meta;
type Story = StoryObj<Meta>;

/** Today: the blue tile and rail, both interviews' times blue. */
const today: Day = {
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
};

export const Today: Story = {
  render: day(today),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Today")).toBeVisible();
    await expect(canvas.getAllByRole("link")).toHaveLength(2);
  },
};

export const AnotherDay: Story = {
  render: day({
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
  }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Today")).not.toBeInTheDocument();
  },
};

export const Past: Story = {
  render: day({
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
  }),
};

export const DateTbd: Story = {
  render: day({
    at: null,
    children: (
      <>
        <InterviewItem href={href("final")} name="Birch Labs, Round 4 · Final, Date TBD" title="Final" subtitle="Birch Labs · Round 4" />
        <InterviewItem href={href("team")} name="Clio, Round 3 · Team fit, Date TBD" title="Team fit" subtitle="Clio · Round 3" />
      </>
    ),
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("TBD")).toHaveLength(1);
  },
};

export const Cancelled: Story = {
  render: day({
    at: on(2, 12),
    cancelled: true,
    children: <InterviewItem href={href("onsite")} title="Onsite" />,
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Cancelled, /)).toHaveClass("sr-only");
  },
};

export const CancelledWithoutADate: Story = {
  render: day({
    at: null,
    cancelled: true,
    children: (
      <>
        <InterviewItem href={href("onsite")} title="Onsite" />
        <InterviewItem href={href("exec")} title="Executive chat" />
      </>
    ),
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("–")).toBeInTheDocument();
    await expect(canvas.getByText("Cancelled, Date TBD")).toHaveClass("sr-only");
  },
};

export const ReadOnly: Story = {
  render: day({
    at: on(2, 12),
    children: <InterviewItem overline="11:00 AM" title="Initial discussion" subtitle="Thomson Reuters · Staff Software Engineer I" />,
  }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Padded: Story = {
  decorators: [(Story) => <div className="max-w-lg rounded-card bg-card px-5 py-6">{Story()}</div>],
  render: () => (
    <InterviewDays padded>
      <InterviewDay {...today} />
    </InterviewDays>
  ),
};

export const Phone: Story = {
  ...MOBILE,
  render: day(today),
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector("ul")!;
    const column = list.querySelector(":scope > li > div")!;
    await expect(column.getBoundingClientRect().left - list.parentElement!.getBoundingClientRect().left).toBe(16);
  },
};

export const Loading: Story = {
  render: () => <InterviewDaysSkeleton days={3} />,
};
