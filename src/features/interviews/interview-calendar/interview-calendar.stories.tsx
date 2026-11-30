import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Card } from "@/components/ui";
import type { DatedInterview, InterviewCategory } from "@/lib/applications";
import { dayKey, monthParam, monthStart } from "@/lib/calendar";
import { previewApplications } from "@/lib/mock-data";
import { NOW } from "@/test/pages";
import { CalendarDaysSkeleton, MonthCalendar } from "@/features/interviews/interview-calendar/interview-calendar";

// The interviews page's calendar (BIG-308), for the landing page's sample applications. Dates are set from the
// Pages stories' fixed today (Wednesday 18 November 2026), and every story runs at it, so which
// week and month a date falls in never depends on the day the tests run (BIG-238: near a month's
// end, "in 2 days" fell in the next month and left the Phone story's week).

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

const meta = {
  component: MonthCalendar,
  args: { interviews },
  parameters: { now: NOW.toISOString(), nextjs: { navigation: { pathname: "/interviews" } } },
  // As on the interviews page: in its card, at the card's width beside the list.
  decorators: [
    (Story) => (
      <div className="max-w-[23.75rem]">
        <Card asChild className="pt-4">
          <section aria-labelledby="interviews-calendar-title" className="flex min-w-0 flex-col">
            <h2 id="interviews-calendar-title" className="sr-only">
              Calendar
            </h2>
            <Story />
          </section>
        </Card>
      </div>
    ),
  ],
} satisfies Meta<typeof MonthCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Today picked, and the days with interviews tinted with a dot. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { pressed: true })).toHaveLength(1);
    await expect(canvas.getAllByRole("button", { name: /, \d interviews?$/ }).length).toBeGreaterThan(0);
  },
};

/** No interviews: the grid with no dots, and today picked with nothing on it. */
export const Empty: Story = { args: { interviews: [] } };

// Two interviews two days from now; the picked day goes in the URL with its month.
const twoDaysOn = new Date(interviews[3].interview.at);
const pickedDay = { month: monthParam(monthStart(twoDaysOn, 0)), day: dayKey(twoDaysOn) };

/**
 * A picked day lists its interviews under the grid. The view lives in the URL, which Storybook's
 * router doesn't follow, so the story starts with the day in it.
 */
export const PickedDay: Story = {
  parameters: { nextjs: { navigation: { pathname: "/interviews", query: pickedDay } } },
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
        pathname: "/interviews",
        query: { month: monthParam(monthStart(inThreeDays, 0)), day: dayKey(inThreeDays) },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No interviews this day.")).toBeVisible();
  },
};

// A rejected application's interview 3 days ago: the calendar keeps it once the application is Done (BIG-206).
const rejected = on("stripe", ["technical", "Rejected Loop"], -3);
rejected.application = { ...rejected.application, status: "done", outcome: "rejected" };
const rejectedDay = new Date(rejected.interview.at);

/** A Done application's completed interview stays on its day (BIG-206). */
export const DoneApplication: Story = {
  args: { interviews: [rejected] },
  parameters: {
    nextjs: {
      navigation: { pathname: "/interviews", query: { month: monthParam(monthStart(rejectedDay, 0)), day: dayKey(rejectedDay) } },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: /^\w+day, / })).toHaveTextContent(/Rejected Loop/);
  },
};

/** Next month: that month's interviews, or a line saying it has none. */
export const NextMonth: Story = {
  parameters: {
    nextjs: { navigation: { pathname: "/interviews", query: { month: monthParam(monthStart(NOW, 1)) } } },
  },
};

/** Long company names on the picked day's lines wrap within the card. */
export const LongText: Story = {
  parameters: { nextjs: { navigation: { pathname: "/interviews", query: pickedDay } } },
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
 * as phones don't hover (BIG-257).
 */
export const Phone: Story = {
  globals: phone,
  play: async ({ canvas }) => {
    const week = canvas.getByRole("table", { name: "This week" });
    await expect(week).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: /\d{4}$/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Show month" })).toHaveClass("underline");
  },
};

/** On a phone after "Show month": the month grid, with "Show this week" to go back. */
export const PhoneMonth: Story = {
  globals: phone,
  parameters: { nextjs: { navigation: { pathname: "/interviews", query: { calendar: "month" } } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("table", { name: "This week" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show this week" })).toHaveClass("underline");
  },
};

/** What the server sends until the browser knows the job seeker's time zone. */
export const Loading: Story = { render: () => <CalendarDaysSkeleton /> };
