import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { application, interview, posting } from "@/test/applications";
import { chooseOption } from "@/test/select";
import { ReportsLead, ReportsView } from "@/features/reports/reports-view/reports-view";

vi.mock("next/navigation", () => import("@/test/navigation"));

afterEach(() => window.history.replaceState(null, "", "/reports"));

// Today is Tuesday 10 November 2026 (src/test/clock.ts).
const recent = application("recent", {
  company: "Maple",
  applied_on: "2026-11-02",
  interviews: [interview("i", { at: "2026-11-06T15:00:00Z", created_at: "2026-11-06T15:00:00Z" })],
});
const older = application("older", { company: "Birch", applied_on: "2026-09-01" });
// Applied 70 days ago with no reply: past the 14 days used until 5 have heard back.
// An interview booked three weeks ahead, so the calendar isn't running dry.
const booked = application("booked", {
  company: "Spruce",
  applied_on: "2026-11-02",
  is_waiting: false,
  interviews: [interview("b", { at: "2026-12-01T15:00:00Z", completed: false })],
});
const quiet = application("quiet", { company: "Quarry", applied_on: "2026-09-01", waiting_since: "2026-09-01" });

function Reports({ applications }: { applications: Parameters<typeof ReportsView>[0]["applications"] }) {
  return (
    <>
      <ReportsLead />
      <ReportsView applications={applications} postings={[]} />
    </>
  );
}

const period = () => screen.getByRole("combobox", { name: "Showing" });
// The first definition in Your activity is the applications sent.
const sent = () => within(screen.getByRole("region", { name: "Your activity" })).getAllByRole("definition")[0];

describe("Reports' tabs", () => {
  it("opens on Now, and keeps a picked tab in the URL, with the line under the heading to match", async () => {
    const user = userEvent.setup();
    render(<Reports applications={[recent, older]} />);
    expect(screen.getByRole("tab", { name: /^Now/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("What to do this week.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Progress" }));
    expect(window.location.search).toBe("?tab=progress");
    expect(screen.getByRole("tabpanel", { name: "Progress" })).toBeInTheDocument();
    expect(screen.getByText("How your search is going.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Improve" }));
    expect(window.location.search).toBe("?tab=improve");
    expect(screen.getByText("What’s working, and where to aim.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /^Now/ }));
    expect(window.location.search).toBe("");
  });

  it("walks back through the tabs picked", async () => {
    const user = userEvent.setup();
    render(<Reports applications={[recent, older]} />);
    const length = window.history.length;
    await user.click(screen.getByRole("tab", { name: "Progress" }));
    await user.click(screen.getByRole("tab", { name: "Improve" }));
    expect(window.history.length).toBe(length + 2);
    act(() => {
      window.history.replaceState(null, "", "/reports?tab=progress");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByRole("tab", { name: "Progress" })).toHaveAttribute("aria-selected", "true");
  });

  it("moves between tabs with the arrow keys, Enter picking one", async () => {
    const user = userEvent.setup();
    render(<Reports applications={[recent, older]} />);
    await user.click(screen.getByRole("tab", { name: /^Now/ }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Progress" })).toHaveFocus();
    expect(window.location.search).toBe("");
    await user.keyboard("{Enter}");
    expect(window.location.search).toBe("?tab=progress");
  });

  it("reads the tab from the URL, Now for an unknown one", () => {
    window.history.replaceState(null, "", "/reports?tab=improve");
    const { unmount } = render(<Reports applications={[recent, older]} />);
    expect(screen.getByRole("tab", { name: "Improve" })).toHaveAttribute("aria-selected", "true");
    unmount();
    window.history.replaceState(null, "", "/reports?tab=later");
    render(<Reports applications={[recent, older]} />);
    expect(screen.getByRole("tab", { name: /^Now/ })).toHaveAttribute("aria-selected", "true");
  });

  it.each(["now", "progress", "improve"])("keeps Show these reports as tables under %s", (tab) => {
    window.history.replaceState(null, "", `/reports?tab=${tab}`);
    render(<Reports applications={[recent, older]} />);
    expect(screen.getByRole("button", { name: "Show these reports as tables" })).toBeInTheDocument();
  });
});

describe("Reports' Now", () => {
  it("lists an application past the usual wait in Needs a nudge, all time, and counts it on the tab", () => {
    window.history.replaceState(null, "", "/reports?period=30d");
    render(<Reports applications={[recent, quiet]} />);
    expect(screen.getByRole("tab", { name: /^Now\s*1 need a nudge$/ })).toBeInTheDocument();
    const nudge = screen.getByRole("region", { name: "Past your usual wait" });
    expect(within(nudge).getByRole("listitem")).toHaveTextContent(/^Quarry, Engineer: no reply in 70 days\./);
  });

  it("says nothing needs the job seeker, with no count, when nothing is past the usual wait and an interview is booked", () => {
    render(<Reports applications={[recent, booked]} />);
    expect(screen.getByRole("tab", { name: "Now" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Past your usual wait" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing needs you this week" })).toBeInTheDocument();
  });
});

describe("Reports' Now, forecast and dry spell", () => {
  // Three Closed applications past round 1, one an Offer, so Maple's chance is 1 in 3.
  const closed = (id: string, outcome: "offer" | "no_offer") =>
    application(id, {
      company: id,
      applied_on: "2026-09-01",
      status: "closed",
      outcome,
      cause: outcome === "offer" ? null : "rejected",
      is_waiting: false,
      interviews: [interview(`${id}-1`, { at: "2026-09-08T15:00:00Z" })],
    });
  const history = [closed("Oak", "offer"), closed("Pine", "no_offer"), closed("Yew", "no_offer")];

  it("warns first, then forecasts, with the weekly target, once there is an Offer", () => {
    render(<Reports applications={[recent, ...history]} />);
    const panel = screen.getByRole("tabpanel", { name: /^Now/ });
    expect(
      within(panel)
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(["Nothing booked", "Your 1 active process adds up to about 0.3 offers"]);
    const bars = within(screen.getByRole("list", { name: "Chance of an Offer, by application" }));
    expect(bars.getAllByRole("listitem")).toHaveLength(1);
    expect(bars.getByText("Maple, round 1: 33% chance of an Offer")).toBeInTheDocument();
    expect(screen.getByText("Send 1 a week.")).toBeInTheDocument();
    expect(screen.getByText("At your rates, one offer takes about 4 applications.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
  });

  it("shows neither the forecast nor the target before the first Offer", () => {
    render(<Reports applications={[recent, booked]} />);
    expect(screen.queryByText("Offer forecast")).not.toBeInTheDocument();
    expect(screen.queryByText(/a week\.$/)).not.toBeInTheDocument();
  });

  it("links to the saved postings when there are some", () => {
    render(<ReportsView applications={[recent]} postings={[posting("p1"), posting("p2")]} />);
    expect(screen.getByRole("link", { name: "Open your 2 saved postings" })).toHaveAttribute("href", "/postings");
  });
});

describe("Reports' Progress", () => {
  it("opens on 90 days, and keeps a picked period in the URL", async () => {
    window.history.replaceState(null, "", "/reports?tab=progress");
    const user = userEvent.setup();
    render(<Reports applications={[recent, older]} />);
    expect(period()).toHaveTextContent("Last 90 days");
    expect(sent()).toHaveTextContent("2");
    expect(screen.getByText("Last 90 days · 12 weeks · 2 in all")).toBeInTheDocument();

    await chooseOption(user, period(), "Last 30 days");
    expect(window.location.search).toBe("?tab=progress&period=30d");
    expect(period()).toHaveTextContent("Last 30 days");
    expect(sent()).toHaveTextContent("1");
    expect(screen.getByText("1 more than the 30 days before")).toBeInTheDocument();
    expect(screen.getByText("Last 30 days · 5 weeks · 1 in all")).toBeInTheDocument();

    await chooseOption(user, period(), "Last 90 days");
    expect(window.location.search).toBe("?tab=progress");
  });

  it("reads the period from the URL, 90 days for an unknown one", () => {
    window.history.replaceState(null, "", "/reports?tab=progress&period=all");
    const { unmount } = render(<Reports applications={[recent, older]} />);
    expect(period()).toHaveTextContent("All time");
    expect(screen.queryByText(/than the .* before$/)).not.toBeInTheDocument();
    unmount();
    window.history.replaceState(null, "", "/reports?tab=progress&period=forever");
    render(<Reports applications={[recent, older]} />);
    expect(period()).toHaveTextContent("Last 90 days");
  });

  it("shows its cards in order, every one but the first two all time", () => {
    window.history.replaceState(null, "", "/reports?tab=progress");
    render(<Reports applications={[recent, older]} />);
    const panel = screen.getByRole("tabpanel", { name: "Progress" });
    expect(
      within(panel)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Your activity",
      "Applications sent, and how many heard back",
      "How far your applications get",
      "How often you pass each kind of interview",
    ]);
    expect(screen.queryByText("Days to a first reply")).not.toBeInTheDocument();
    expect(screen.queryByText("Where every application stands")).not.toBeInTheDocument();
    expect(screen.queryByText(/busiest week/)).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("swaps every chart for a table of the same numbers, and back", async () => {
    window.history.replaceState(null, "", "/reports?tab=progress");
    const user = userEvent.setup();
    render(<Reports applications={[recent, older]} />);
    await user.click(screen.getByRole("button", { name: "Show these reports as tables" }));
    expect(screen.getAllByRole("table").map((table) => table.getAttribute("aria-label"))).toEqual([
      "Applications sent each week, and how many heard back",
      "How far your applications get",
    ]);
    await user.click(screen.getByRole("button", { name: "Show these reports as charts" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("Reports' Improve", () => {
  it("says there's nothing to go on when no takeaway repeats", () => {
    window.history.replaceState(null, "", "/reports?tab=improve");
    render(<Reports applications={[recent, older]} />);
    expect(screen.queryByRole("heading", { name: "Takeaways you keep writing" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing to go on yet" })).toBeInTheDocument();
  });
});
