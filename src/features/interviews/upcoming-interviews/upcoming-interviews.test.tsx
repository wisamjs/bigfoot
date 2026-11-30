import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getUpcoming, type DatedInterview } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { expectNothingInjected, forgetXss, poisoned, XSS_NOW, XSS_PAIRS } from "@/test/xss";
import { UpcomingInterviews, UpcomingInterviewsSkeleton } from "@/features/interviews/upcoming-interviews/upcoming-interviews";

beforeEach(() => {
  // Friday 20 November 2026, mid-afternoon.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 20, 15, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

/** One interview at 10:00 on each given day of November, soonest first, each with its own company. */
function upcomingOn(...days: number[]): DatedInterview[] {
  return days.map((day, n) => {
    const at = new Date(2026, 10, day, 10, 0).toISOString();
    return { application: application(`a${n}`, { company: `Company ${n}` }), interview: { ...interview(`i${n}`, { at }), at } };
  });
}

function rows() {
  return screen.getAllByRole("link", { name: /^Open interview: / });
}

describe("UpcomingInterviews", () => {
  it("lists the three interviews after the next up card's, soonest first, each opening its interview page", () => {
    render(<UpcomingInterviews upcoming={upcomingOn(21, 22, 24, 25, 27)} waiting={0} />);
    // Company 0's is the next up card's; Company 4's is the fifth.
    expect(rows().map((row) => row.getAttribute("href"))).toEqual([
      "/applications/a1/interviews/i1",
      "/applications/a2/interviews/i2",
      "/applications/a3/interviews/i3",
    ]);
    expect(rows()[0]).toHaveAccessibleName(/^Open interview: Company 1, Technical, Sunday, November 22 at 10:00/);
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("ends with View all interviews, a link to the interviews page", () => {
    render(<UpcomingInterviews upcoming={upcomingOn(21, 22)} waiting={0} />);
    expect(screen.getByRole("link", { name: "View all interviews" })).toHaveAttribute("href", "/interviews");
  });

  it("says nothing else is booked when the next up card's is the only one", () => {
    render(<UpcomingInterviews upcoming={upcomingOn(21)} waiting={0} />);
    expect(screen.getByText("Nothing else booked yet.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Open interview: / })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all interviews" })).toBeInTheDocument();
  });

  it("says all is quiet with nothing upcoming, or how many applications wait to hear back", () => {
    const { unmount } = render(<UpcomingInterviews upcoming={[]} waiting={0} />);
    expect(screen.getByRole("heading", { name: "All quiet in the woods" })).toBeInTheDocument();
    unmount();

    render(<UpcomingInterviews upcoming={[]} waiting={2} />);
    expect(screen.getByRole("heading", { name: "No upcoming interviews" })).toBeInTheDocument();
    expect(screen.getByText(/^2 applications are waiting to hear back/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all interviews" })).toBeInTheDocument();
  });
});

describe("UpcomingInterviews on a phone (BIG-195)", () => {
  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({ matches: !query.includes("min-width"), addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("puts each interview's time under its DateTile, toned as on desktop, and not how far off it is (BIG-267)", () => {
    render(<UpcomingInterviews upcoming={upcomingOn(20, 21, 25)} waiting={0} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    for (const item of items) {
      // The tile is aria-hidden, with no role, so this finds it by its day; its month is beside the day.
      const day = within(item).getByText(/^2[15]$/);
      // eslint-disable-next-line testing-library/no-node-access -- see above
      expect(day.parentElement).toHaveClass("border-line-medium");
      expect(within(item).getByText("Nov")).toBeInTheDocument();
      expect(within(item).getByText(/^10:00/)).toBeInTheDocument();
      expect(within(item).queryByText(/^(Today|Tomorrow|In \d+ days)$/)).not.toBeInTheDocument();
    }
    expect(within(items[0]).getByText("Company 1")).toBeInTheDocument();
  });
});

describe("UpcomingInterviewsSkeleton", () => {
  it("draws three rows and the link's place, hidden from assistive tech", () => {
    render(<UpcomingInterviewsSkeleton />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    // Skeleton shapes are aria-hidden, with no role or text, so this checks the DOM itself.
    // eslint-disable-next-line testing-library/no-node-access -- see above
    expect(document.querySelectorAll("ul[aria-hidden] > li")).toHaveLength(3);
  });
});

describe.each(XSS_PAIRS)("typed script (BIG-89): %j with Posting link %j", (payload, url) => {
  beforeEach(() => {
    forgetXss();
    vi.setSystemTime(XSS_NOW);
  });

  it("shows as text in the card's rows", () => {
    // The poisoned application's interviews twice over: the first is the next up card's, so the second is listed.
    const [first] = getUpcoming([poisoned(payload, url)]);
    render(<UpcomingInterviews upcoming={[first, first]} waiting={0} />);
    expect(screen.getAllByText(payload, { exact: false }).length).toBeGreaterThan(0);
    expectNothingInjected();
  });
});
