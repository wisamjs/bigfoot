import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatedInterview } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { CalendarDaysSkeleton, MonthCalendar } from "@/features/interviews/interview-calendar/interview-calendar";
import { getUpcoming } from "@/lib/applications";
import { dayKey, monthParam, monthStart } from "@/lib/calendar";
import { expectNothingInjected, forgetXss, poisoned, XSS_NOW, XSS_PAIRS } from "@/test/xss";

vi.mock("next/navigation", () => import("@/test/navigation"));

beforeEach(() => {
  // Friday 20 November 2026, mid-afternoon. Only Date is faked, so user events still run.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 20, 15, 0));
});

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, "", "/interviews");
});

/** One interview at 10:00 on each given day of November, with its own company. */
function interviewsOn(...days: number[]): DatedInterview[] {
  return days.map((day, n) => {
    const at = new Date(2026, 10, day, 10, 0).toISOString();
    return { application: application(`a${n}`, { company: `Company ${n}` }), interview: { ...interview(`i${n}`, { at }), at } };
  });
}

/** The picked day's panel under the grid, named by its date. */
function pickedDay() {
  return screen.getByRole("region", { name: /^\w+day, / });
}

describe("MonthCalendar", () => {
  it("shows the month grid, Monday first, with every day of the month a button and today picked", () => {
    render(<MonthCalendar interviews={interviewsOn(25)} />);
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent(/^Mon/);
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByRole("button", { pressed: true })).toHaveAccessibleName(/November 20$/);
    expect(screen.getByRole("button", { name: /November 25, 1 interview$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /November 3$/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Today" })).not.toBeInTheDocument();
  });

  it("shows a picked day's interviews under the grid, each opening its interview page", async () => {
    const user = userEvent.setup();
    render(<MonthCalendar interviews={interviewsOn(2, 25)} />);
    expect(within(pickedDay()).getByText("No interviews this day.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /November 25, 1 interview$/ }));
    expect(screen.getByRole("button", { name: /November 25, 1 interview$/ })).toHaveAttribute("aria-pressed", "true");
    const link = within(pickedDay()).getByRole("link", { name: /Company 1$/ });
    expect(link).toHaveAttribute("href", "/applications/a1/interviews/i1");
    expect(link).toHaveTextContent(/Technical · Company 1/);
  });

  it("keeps the month and picked day in the URL", async () => {
    const user = userEvent.setup();
    render(<MonthCalendar interviews={interviewsOn(2, 25)} />);

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(window.location.search).toBe("?month=2026-12");

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(window.location.search).toBe("");
    await user.click(screen.getByRole("button", { name: /November 25, 1 interview$/ }));
    expect(window.location.search).toBe("?day=2026-11-25");

    // Picking today again is the default view.
    await user.click(screen.getByRole("button", { name: /November 20$/ }));
    expect(window.location.search).toBe("");
  });

  it("opens on the month and day the URL gives, as Back from an interview page does", () => {
    window.history.replaceState(null, "", "/interviews?month=2026-12&day=2026-12-04");
    const at = new Date(2026, 11, 4, 10, 0).toISOString();
    render(
      <MonthCalendar
        interviews={[{ application: application("dec", { company: "December Co" }), interview: { ...interview("dec-1", { at }), at } }]}
      />,
    );
    expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /December 4, 1 interview$/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(pickedDay()).getByRole("link", { name: /December Co$/ })).toBeInTheDocument();
  });

  it("opens this month with today picked for a malformed month or day", () => {
    window.history.replaceState(null, "", "/interviews?month=soon&day=2026-02-31");
    render(<MonthCalendar interviews={interviewsOn(25)} />);
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { pressed: true })).toHaveAccessibleName(/November 20$/);
  });
});

describe("MonthCalendar on a phone (BIG-195)", () => {
  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({ matches: !query.includes("min-width"), addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows this week, Monday first, with today picked and days with interviews named", () => {
    render(<MonthCalendar interviews={interviewsOn(21, 25)} />);
    const week = screen.getByRole("table", { name: "This week" });
    const days = within(week).getAllByRole("button");
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveAccessibleName(/November 16$/);
    expect(days[6]).toHaveAccessibleName(/November 22$/);
    expect(within(week).getByRole("button", { pressed: true })).toHaveAccessibleName(/November 20$/);
    expect(within(week).getByRole("button", { name: /November 21, 1 interview$/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next month" })).not.toBeInTheDocument();
  });

  it("picks a day of the week as the month grid does", async () => {
    const user = userEvent.setup();
    render(<MonthCalendar interviews={interviewsOn(21, 25)} />);
    await user.click(screen.getByRole("button", { name: /November 21, 1 interview$/ }));
    expect(screen.getByRole("button", { name: /November 21, 1 interview$/ })).toHaveAttribute("aria-pressed", "true");
    expect(pickedDay()).toHaveTextContent(/Company 0/);
    expect(window.location.search).toBe("?day=2026-11-21");
    expect(screen.getByRole("table", { name: "This week" })).toBeInTheDocument();
  });

  it("opens the month grid with Show month, kept in the URL for Back, and returns with Show this week", async () => {
    const user = userEvent.setup();
    render(<MonthCalendar interviews={interviewsOn(21, 25)} />);
    await user.click(screen.getByRole("button", { name: "Show month" }));
    expect(window.location.search).toBe("?calendar=month");
    expect(screen.queryByRole("table", { name: "This week" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: new RegExp(`^November 2026$`) })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /November 3$/ }));
    expect(pickedDay()).toHaveTextContent("No interviews this day.");
    await user.click(screen.getByRole("button", { name: "Show this week" }));
    expect(window.location.search).toBe("");
    expect(screen.getByRole("table", { name: "This week" })).toBeInTheDocument();
  });

  it("shows the month grid for another month or a day outside this week", () => {
    window.history.replaceState(null, "", "/interviews?day=2026-11-25");
    render(<MonthCalendar interviews={interviewsOn(21, 25)} />);
    expect(screen.queryByRole("table", { name: "This week" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /November 25, 1 interview$/ })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("CalendarDaysSkeleton", () => {
  it("draws a five-week month, hidden from assistive tech", () => {
    // Skeleton shapes are aria-hidden, with no role or text, so this checks the DOM itself.
    // eslint-disable-next-line testing-library/no-node-access -- see above
    const calendar = render(<CalendarDaysSkeleton />).container.firstElementChild!;
    expect(calendar).toHaveAttribute("aria-hidden", "true");
    // eslint-disable-next-line testing-library/no-node-access -- see above
    expect(calendar.querySelectorAll(".grid-cols-7 > .h-12")).toHaveLength(35);
  });
});

describe.each(XSS_PAIRS)("typed script (BIG-89): %j with Posting link %j", (payload, url) => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows as text on its picked day", () => {
    const interviews = getUpcoming([poisoned(payload, url)]);
    // The calendar opens on the interview's day, whose panel names it.
    const at = new Date(interviews[0].interview.at);
    window.history.replaceState(null, "", `/interviews?month=${monthParam(monthStart(at, 0))}&day=${dayKey(at)}`);
    render(<MonthCalendar interviews={interviews} />);
    expect(screen.getAllByText(payload, { exact: false }).length).toBeGreaterThan(0);
    expectNothingInjected();
  });
});
