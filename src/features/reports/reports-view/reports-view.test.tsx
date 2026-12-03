import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { application, interview } from "@/test/applications";
import { ReportsView } from "@/features/reports/reports-view/reports-view";

vi.mock("next/navigation", () => import("@/test/navigation"));

afterEach(() => window.history.replaceState(null, "", "/reports"));

// Today is Tuesday 10 November 2026 (src/test/clock.ts).
const recent = application("recent", {
  company: "Maple",
  applied_on: "2026-11-02",
  interviews: [interview("i", { at: "2026-11-06T15:00:00Z", created_at: "2026-11-06T15:00:00Z" })],
});
const older = application("older", { company: "Birch", applied_on: "2026-09-01" });

const periods = () => screen.getByRole("radiogroup", { name: "Period" });
// The first definition in the totals is the applications sent.
const sent = () => within(screen.getByRole("region", { name: /^Totals for/ })).getAllByRole("definition")[0];

describe("Reports' period", () => {
  it("opens on 90 days, and keeps a picked period in the URL, so Back returns to the last", async () => {
    const user = userEvent.setup();
    render(<ReportsView applications={[recent, older]} />);
    expect(within(periods()).getByRole("radio", { name: "90 days" })).toBeChecked();
    expect(sent()).toHaveTextContent("2");

    await user.click(within(periods()).getByRole("radio", { name: "30 days" }));
    expect(window.location.search).toBe("?period=30d");
    expect(within(periods()).getByRole("radio", { name: "30 days" })).toBeChecked();
    expect(sent()).toHaveTextContent("1");
    expect(screen.getByText("1 more than the 30 days before")).toBeInTheDocument();

    await user.click(within(periods()).getByRole("radio", { name: "90 days" }));
    expect(window.location.search).toBe("");
  });

  it("reads the period from the URL, 90 days for an unknown one", () => {
    window.history.replaceState(null, "", "/reports?period=all");
    const { unmount } = render(<ReportsView applications={[recent, older]} />);
    expect(within(periods()).getByRole("radio", { name: "All time" })).toBeChecked();
    expect(screen.queryByText(/than the .* before$/)).not.toBeInTheDocument();
    unmount();
    window.history.replaceState(null, "", "/reports?period=forever");
    render(<ReportsView applications={[recent, older]} />);
    expect(within(periods()).getByRole("radio", { name: "90 days" })).toBeChecked();
  });

  it("swaps every chart for a table of the same numbers, and back", async () => {
    const user = userEvent.setup();
    render(<ReportsView applications={[recent, older]} />);
    await user.click(screen.getByRole("button", { name: "Show these reports as tables" }));
    expect(screen.getAllByRole("table").map((table) => table.getAttribute("aria-label"))).toEqual([
      "Applications sent each week",
      "From applying to Offer",
      "Days to a first reply",
      "Interviews completed, by category",
    ]);
    expect(
      within(screen.getByRole("table", { name: "Days to a first reply" })).getByRole("row", { name: "Maple 4 days" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show these reports as charts" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("leaves out the takeaways card when no takeaway repeats", () => {
    render(<ReportsView applications={[recent, older]} />);
    expect(screen.queryByRole("heading", { name: "Takeaways you keep writing" })).not.toBeInTheDocument();
  });
});

describe("Reports' Needs a nudge", () => {
  it("comes first, all time, whatever the period, listing an application past the usual wait", () => {
    // Applied 70 days ago with no reply: past the 14 days used until 5 have heard back.
    const quiet = application("quiet", { company: "Quarry", applied_on: "2026-09-01", waiting_since: "2026-09-01" });
    window.history.replaceState(null, "", "/reports?period=30d");
    render(<ReportsView applications={[recent, quiet]} />);
    const regions = screen.getAllByRole("region");
    expect(regions[0]).toHaveAccessibleName("Past your usual wait");
    expect(within(regions[0]).getByRole("listitem")).toHaveTextContent(/^Quarry, Engineer: no reply in 70 days\./);
  });

  it("is left out when nothing is past the usual wait", () => {
    render(<ReportsView applications={[recent]} />);
    expect(screen.queryByRole("region", { name: "Past your usual wait" })).not.toBeInTheDocument();
  });
});
