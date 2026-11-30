import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui";
import { AddInterviewLink } from "@/features/applications";
import type { DatedInterview, Interview, InterviewCategory } from "@/lib/applications";
import { dayKey, monthParam, monthStart } from "@/lib/calendar";
import { previewApplications } from "@/lib/mock-data";
import { NOW } from "@/test/pages";
import { InterviewCalendar, InterviewCalendarSkeleton } from "@/features/interviews/interview-calendar/interview-calendar";

// Home's interviews card, for the landing page's sample applications. Dates are set from the
// Pages stories' fixed today (Wednesday 18 November 2026), and every story runs at it, so which
// week and month a date falls in never depends on the day the tests run (BIG-238: near a month's
// end, "in 2 days" fell in the next month and left the Phone story's agenda).

/**
 * An interview of the sample application `id`, its category and title, `days` from now (negative is
 * past), at 10:00 local time.
 */
function on(id: string, [category, title]: [InterviewCategory, string], days: number): DatedInterview {
  const application = previewApplications().find((a) => a.id === id)!;
  const at = new Date(NOW);
  at.setDate(at.getDate() + days); // calendar days: days × 24h misses by one across a DST change
  at.setHours(10, 0, 0, 0);
  const iso = at.toISOString();
  return {
    application,
    interview: { ...application.interviews[0], id: `${id}-${category}-${days}`, category, title, at: iso, completed: days < 0 },
  };
}

const interviews = [
  on("datadog", ["recruiter", "Recruiter Screen"], -6),
  on("linear", ["hiring_manager", "Hiring Manager"], -2),
  on("stripe", ["recruiter", "Recruiter Screen"], 1),
  on("datadog", ["technical", "Technical"], 2),
  on("linear", ["technical", "Pair Programming"], 2),
  on("figma", ["system_design", "Retrospective System Design"], 5),
  on("notion", ["recruiter", "Recruiter Screen"], 9),
];

/** An Unscheduled interview of the sample application `id` (BIG-221): through to the next round, no date yet. */
function tbd(id: string, [category, title]: [InterviewCategory, string]): DatedInterview<Interview> {
  const application = previewApplications().find((a) => a.id === id)!;
  return {
    application,
    interview: {
      ...application.interviews[0],
      id: `${id}-${category}-tbd`,
      category,
      title,
      at: null,
      completed: false,
      created_at: NOW.toISOString(),
    },
  };
}

const unscheduled = [tbd("figma", ["people_management", "Leadership"]), tbd("notion", ["hiring_manager", "Hiring Manager"])];

const meta = {
  component: InterviewCalendar,
  args: { interviews, waiting: 0 },
  parameters: { now: NOW.toISOString(), nextjs: { navigation: { pathname: "/home" } } },
  // As on Home: inside the interviews card, at the card's width.
  decorators: [
    (Story) => (
      <div className="max-w-[23.75rem]">
        <Card edge="brand" asChild>
          <section aria-labelledby="interviews-title" className="flex min-w-0 flex-col">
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
} satisfies Meta<typeof InterviewCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Today picked, past interviews muted, upcoming ones in the agenda, each with its › to open it. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { pressed: true })).toHaveLength(1);
    await expect(canvas.getAllByRole("link", { name: /^Open interview: / }).length).toBeGreaterThan(0);
  },
};

/** No interviews and no applications waiting: all quiet in the woods. */
export const Empty: Story = { args: { interviews: [] } };

/** No interviews this month, with applications waiting to hear back. */
export const Waiting: Story = { args: { interviews: [], waiting: 3 } };

// Two interviews two days from now; the picked day goes in the URL with its month.
const twoDaysOn = new Date(interviews[3].interview.at);
const pickedDay = { month: monthParam(monthStart(twoDaysOn, 0)), day: dayKey(twoDaysOn) };

/**
 * A picked day lists its interviews under the grid. The view lives in the URL, which Storybook's
 * router doesn't follow, so the story starts with the day in it.
 */
export const PickedDay: Story = {
  parameters: { nextjs: { navigation: { pathname: "/home", query: pickedDay } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /, 2 interviews$/ })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("region", { name: /^\w+day, / })).toHaveTextContent(/Technical/);
  },
};

const inThreeDays = new Date(NOW);
inThreeDays.setDate(inThreeDays.getDate() + 3);

/** A picked day with nothing on it. */
export const PickedEmptyDay: Story = {
  parameters: {
    nextjs: {
      navigation: {
        pathname: "/home",
        query: { month: monthParam(monthStart(inThreeDays, 0)), day: dayKey(inThreeDays) },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No interviews this day.")).toBeVisible();
  },
};

// A rejected application's interview 3 days ago: Home keeps it once the application is Done (BIG-206).
const rejected = on("stripe", ["technical", "Rejected Loop"], -3);
rejected.application = { ...rejected.application, status: "done", outcome: "rejected" };
const rejectedDay = new Date(rejected.interview.at);

/** A Done application's completed interview stays on its day (BIG-206). */
export const DoneApplication: Story = {
  args: { interviews: [rejected] },
  parameters: {
    nextjs: {
      navigation: { pathname: "/home", query: { month: monthParam(monthStart(rejectedDay, 0)), day: dayKey(rejectedDay) } },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: /^\w+day, / })).toHaveTextContent(/Rejected Loop/);
  },
};

/** Next month: that month's interviews, or a line saying it has none. */
export const NextMonth: Story = {
  parameters: {
    nextjs: { navigation: { pathname: "/home", query: { month: monthParam(monthStart(NOW, 1)) } } },
  },
};

/** Many interviews: the agenda narrows its window. */
export const Busy: Story = {
  args: {
    interviews: [
      ...interviews,
      ...(
        [
          ["culture", "Culture"],
          ["people_management", "Leadership"],
          ["technical", "Technical"],
          ["people_management", "People Management"],
          ["decision_maker", "Strategic Alignment with Sr Director"],
        ] as const
      ).map(([category, title], i) => on(previewApplications()[i].id, [category, title], 3 + i)),
    ],
  },
};

export const LongText: Story = {
  args: {
    interviews: interviews.map((d) => ({
      ...d,
      application: {
        ...d.application,
        company: "Northern Lights Software Engineering Co-operative of British Columbia",
        title: "Principal Staff Software Engineer, Developer Platform and Infrastructure",
      },
    })),
  },
};

const phone = { viewport: { value: "mobile1", isRotated: false } };

/**
 * On a phone (BIG-195): this week's row of days, Monday first, with "Show month", underlined at rest
 * as phones don't hover (BIG-257). The agenda puts each interview's time under its tile, coloured
 * as the desktop's: blue while ahead, grey once past (BIG-267).
 */
export const Phone: Story = {
  globals: phone,
  play: async ({ canvas }) => {
    const week = canvas.getByRole("table", { name: "This week" });
    await expect(week).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: /\d{4}$/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Show month" })).toHaveClass("underline");
    await expect(canvas.queryByText(/^(Today|Tomorrow|In \d+ days)$/)).not.toBeInTheDocument();
  },
};

/** On a phone after "Show month": the month grid, with "Show this week" to go back. */
export const PhoneMonth: Story = {
  globals: phone,
  parameters: { nextjs: { navigation: { pathname: "/home", query: { calendar: "month" } } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("table", { name: "This week" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show this week" })).toHaveClass("underline");
  },
};

/** What the server sends until the browser knows the job seeker's time zone. */
export const Loading: Story = { render: () => <InterviewCalendarSkeleton /> };

/**
 * Unscheduled interviews (BIG-221): a "Date TBD" group at the end of the agenda, outside its five,
 * each with its company and round number and a link to its interview page. They're never on the grid.
 */
export const DateTbd: Story = {
  args: { unscheduled },
  play: async ({ canvas }) => {
    const group = await canvas.findByRole("region", { name: "Date TBD" });
    await expect(group).toHaveTextContent("2 interviews");
    await expect(canvas.getByRole("link", { name: /^Open interview: Figma, Round \d+ · Leadership, Date TBD$/ })).toBeVisible();
  },
};

/** Only Unscheduled interviews: the Date TBD group shows, and Bigfoot's empty state gives way to it. */
export const OnlyDateTbd: Story = {
  args: { interviews: [], unscheduled, waiting: 1 },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "Date TBD" })).toBeVisible();
    await expect(canvas.queryByText("No interviews this month")).not.toBeInTheDocument();
    await expect(canvas.queryByText("All quiet in the woods")).not.toBeInTheDocument();
  },
};

/** On a phone: the Date TBD group under the week's agenda. */
export const DateTbdPhone: Story = { ...DateTbd, globals: { viewport: { value: "mobile1", isRotated: false } } };
