import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { dayOf, on } from "@/test/pages";
import {
  DaysFromToday,
  GetReadyFor,
  InterviewDayTime,
  InterviewTime,
  ShortDay,
} from "@/features/applications/application-when/application-when";

// When an interview is, in the viewer's time zone, at the stories' fixed today (Wednesday
// 18 November 2026, 9:30). Each piece renders after hydration, so the plays find it.

const meta = {
  component: InterviewDayTime,
  args: { at: on(2, 13, 30) },
} satisfies Meta<typeof InterviewDayTime>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DayAndTime: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("1:30 PM")).toBeVisible();
    await expect(canvas.getByText("Fri, Nov 20")).toBeVisible();
  },
};

export const DayAndTimeNarrow: Story = {
  ...DayAndTime,
  decorators: [(Story) => <div className="w-24">{Story()}</div>],
};

export const TimeAlone: Story = {
  render: (args) => <InterviewTime at={args.at} />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("1:30 PM")).toBeVisible();
  },
};

export const InDays: Story = {
  render: () => (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      <li>
        <DaysFromToday date={dayOf(0)} />
      </li>
      <li>
        <DaysFromToday date={dayOf(1)} />
      </li>
      <li>
        <DaysFromToday date={dayOf(-1)} />
      </li>
      <li>
        <DaysFromToday date={dayOf(2)} />
      </li>
      <li>
        <DaysFromToday date={dayOf(-26)} />
      </li>
      <li>
        Completed · <DaysFromToday date={on(-10, 11)} capitalize />
      </li>
    </ul>
  ),
  play: async ({ canvas }) => {
    // The words appear once the browser's today is known, after hydration.
    await canvas.findByText("today");
    for (const text of ["today", "tomorrow", "yesterday", "in 2 days", "26 days ago"]) {
      expect(canvas.getByText(text)).toBeVisible();
    }
    await expect(canvas.getByText("Completed · 10 days ago")).toBeVisible();
  },
};

export const DayWithoutTime: Story = {
  render: (args) => <ShortDay at={args.at} />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Nov 20")).toBeVisible();
  },
};

export const GetReadyThisWeek: Story = {
  render: (args) => <GetReadyFor at={args.at} />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Get ready for Friday")).toBeVisible();
  },
};

export const GetReadyLater: Story = {
  args: { at: on(11, 9) },
  render: (args) => <GetReadyFor at={args.at} />,
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Get ready for Nov 29")).toBeVisible();
  },
};
