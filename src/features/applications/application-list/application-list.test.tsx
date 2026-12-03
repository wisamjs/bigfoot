import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { application, interview } from "@/test/applications";
import { ApplicationList, ApplicationListSkeleton } from "@/features/applications/application-list/application-list";

const applied = application("Acme");
const waiting = application("Dune", {
  waiting_since: "2026-11-06T15:00:00Z",
  interviews: [interview("screen", { at: "2026-11-06T15:00:00Z", completed: true, category: "recruiter", title: "Recruiter Screen" })],
});
const scheduled = application("Birch", {
  is_waiting: false,
  interviews: [
    interview("past", { at: "2026-11-02T15:00:00Z", completed: true, category: "recruiter", title: "Recruiter Screen" }),
    interview("next", { at: "2027-01-05T15:00:00Z", completed: false, category: "technical", title: "Technical" }),
  ],
});
const offer = application("Cedar", { status: "closed", outcome: "offer", is_waiting: false });
const rejected = application("Umbrella", { status: "closed", outcome: "no_offer", cause: "rejected", is_waiting: false });
const all = [applied, waiting, scheduled, offer, rejected];

beforeEach(() => {
  // Friday 20 November 2026, mid-afternoon. Only Date is faked, so user events still run.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 20, 15, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

/** A local time on a day of November 2026, as an ISO timestamp. */
function nov(day: number, hour = 14) {
  return new Date(2026, 10, day, hour, 0).toISOString();
}

/** Each body row's company and progress label, in order. */
function rows() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole("cell");
      return [cells[0].querySelector("p")?.textContent, cells[1].querySelector("span")?.textContent];
    });
}

/** A row's cell: 0 application (with the phone's stacked copy), 1 progress, 2 Next, 3 location. */
function cell(company: string, n: number) {
  return within(row(company)).getAllByRole("cell")[n];
}

/** The classes of each interview's mark in a cell's progress. */
function marks(container: HTMLElement) {
  // The marks are decoration (aria-hidden), with no role or text to query by.
  return [...container.querySelectorAll("[data-mark]")].map((mark) => mark.className);
}

/** A row by its company. */
function row(company: string) {
  return screen.getAllByRole("row").find((r) => r.querySelector("p")?.textContent?.includes(company))!;
}

describe("ApplicationList", () => {
  it("is one table: application, progress, Next, location", () => {
    render(<ApplicationList applications={all} linked />);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Application",
      "Progress",
      "Next",
      "Location",
      "Opens the application",
    ]);
  });

  it("orders rows in order of progress, Interview scheduled, Waiting, Applied, then Offer, leaving other Closed ones off", () => {
    render(<ApplicationList applications={all} />);
    expect(rows()).toEqual([
      ["Birch", "Interview scheduled"],
      ["Dune", "Waiting · 14 days"],
      ["Acme", "Applied · 19 days"],
      ["Cedar", "Offer"],
    ]);
  });

  it("shows only the Closed rows when Closed is picked", () => {
    render(<ApplicationList applications={all} shown="closed" />);
    expect(rows()).toEqual([["Umbrella", "Closed"]]);
  });

  it("marks every interview: completed green, the next in the brand colour, later ones muted", () => {
    const app = application("Birch", {
      is_waiting: false,
      interviews: [
        interview("closed", { at: nov(2), completed: true }),
        interview("next", { at: nov(23), completed: false }),
        interview("later", { at: nov(30), completed: false }),
      ],
    });
    render(<ApplicationList applications={[app]} />);
    const [completed, next, later] = marks(cell("Birch", 1));
    expect(completed).toContain("bg-fg-success-strong");
    expect(next).toContain("bg-brand");
    expect(later).toContain("bg-line-medium");
    expect(within(cell("Birch", 1)).getByText("1 of 3 interviews completed")).toHaveClass("sr-only");
    // Beside the strip, "1 of 3", as the application page counts them.
    expect(within(cell("Birch", 1)).getByText("1 of 3")).toBeInTheDocument();
    // The phone's stacked copy marks them the same way.
    expect(marks(cell("Birch", 0))).toEqual([completed, next, later]);
  });

  it("marks a Closed application's completed interviews grey (BIG-177)", () => {
    const past = interview("u-past", { at: "2026-11-02T15:00:00Z", completed: true, category: "recruiter", title: "Recruiter Screen" });
    render(<ApplicationList applications={[{ ...rejected, interviews: [past] }]} shown="closed" />);
    expect(marks(cell("Umbrella", 1))).toEqual([expect.stringContaining("bg-tone-gray-fg")]);
  });

  it("shows no strip or count for an application with no interviews", () => {
    render(<ApplicationList applications={[applied]} />);
    expect(marks(cell("Acme", 1))).toEqual([]);
    expect(within(cell("Acme", 1)).queryByText(/ of /)).not.toBeInTheDocument();
  });

  it("makes the company the row's heaviest text, and the next interview's title lighter (BIG-259)", () => {
    render(<ApplicationList applications={[scheduled]} />);
    expect(within(cell("Birch", 0)).getByText("Birch")).toHaveClass("font-semibold");
    expect(within(cell("Birch", 0)).getByText("Technical")).toHaveClass("font-medium");
    expect(within(cell("Birch", 2)).getByText("Technical")).toHaveClass("font-medium");
  });

  it("labels progress by group, each in its own colour", () => {
    render(<ApplicationList applications={all} />);
    expect(within(cell("Dune", 1)).getByText("Waiting · 14 days")).toHaveClass("text-fg-warning");
    expect(within(cell("Acme", 1)).getByText("Applied · 19 days")).toHaveClass("text-heading");
    expect(within(cell("Acme", 1)).getByText("Applied · 19 days")).not.toHaveClass("text-fg-warning");
    expect(within(cell("Birch", 1)).getByText("Interview scheduled")).toHaveClass("text-tone-blue-fg");
    expect(within(cell("Cedar", 1)).getByText("Offer")).toHaveClass("text-fg-success-strong");
  });

  it("explains the list when there's nothing to show", () => {
    render(<ApplicationList applications={[rejected]} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/Open applications show up here/)).toBeInTheDocument();
  });

  it("shows each upcoming interview's title, soonest first, with its category and date for screen readers", () => {
    const app = application("Birch", {
      is_waiting: false,
      interviews: [
        interview("past", { at: "2026-11-02T15:00:00Z", completed: true, category: "recruiter", title: "Recruiter Screen" }),
        interview("am", { at: "2027-01-05T15:00:00Z", completed: false, category: "hiring_manager", title: "Final Round" }),
        interview("pm", { at: "2027-01-05T19:00:00Z", completed: false, category: "technical", title: "Technical" }),
      ],
    });
    render(<ApplicationList applications={[app]} linked />);
    const next = cell("Birch", 2);
    expect(within(next).getByText("Final Round")).toHaveClass("font-medium", "text-heading");
    expect(within(next).getByText("+1 later")).toBeInTheDocument();
    expect(next).toHaveTextContent(
      /Upcoming interviews: Final Round, Hiring manager, Tue, Jan 5 · .*; Technical, Technical, Tue, Jan 5 · /,
    );
    expect(screen.queryByText("Recruiter Screen")).not.toBeInTheDocument();
  });

  it("opens Next's tooltip, each upcoming interview on a line, on a tap as well as hover and focus", async () => {
    const app = application("Birch", {
      is_waiting: false,
      interviews: [
        interview("am", { at: "2027-01-05T15:00:00Z", completed: false, category: "hiring_manager", title: "Final Round" }),
        interview("pm", { at: null, completed: false, category: "technical", title: "Technical" }),
      ],
    });
    render(<ApplicationList applications={[app]} linked />);
    await userEvent.pointer({ keys: "[TouchA]", target: within(cell("Birch", 2)).getByRole("button") });
    // For the eye, a line each; screen readers hear the tooltip as the trigger reads.
    expect(
      await screen.findByText(/^Final Round · Hiring manager · Tue, Jan 5 · \S+ [AP]M\sTechnical · Technical · Date TBD$/),
    ).toBeVisible();
    expect(screen.getByRole("tooltip")).toHaveTextContent(/^Final Round, Hiring manager, Tue, Jan 5 · .*; Technical, Technical, Date TBD$/);
  });

  it("puts the next interview's day and time in the brand colour when it is today or tomorrow", () => {
    const soon = application("Birch", { is_waiting: false, interviews: [interview("t", { at: nov(21), completed: false })] });
    const later = application("Cedar", { is_waiting: false, interviews: [interview("l", { at: nov(25), completed: false })] });
    render(<ApplicationList applications={[soon, later]} linked />);
    expect(within(cell("Birch", 2)).getByText(/^Tomorrow · /)).toHaveClass("text-fg-brand");
    expect(within(cell("Cedar", 2)).getByText(/^In 5 days · /)).toHaveClass("text-body");
    // On a phone, Next on one line.
    expect(within(cell("Birch", 0)).getByText(/^tomorrow /)).toHaveClass("text-fg-brand");
    expect(within(cell("Cedar", 0)).getByText("in 5 days")).toBeInTheDocument();
  });

  it("leaves Next empty while Applied or Waiting, as the progress pill already says it", () => {
    render(<ApplicationList applications={[applied, waiting]} />);
    expect(cell("Acme", 2)).toHaveTextContent(/^—$/);
    expect(cell("Dune", 2)).toHaveTextContent(/^—$/);
    expect(screen.queryByText("Nothing booked")).not.toBeInTheDocument();
    expect(screen.queryByText(/Waiting since/)).not.toBeInTheDocument();
  });

  it("names an Unscheduled next interview without Date TBD, which the progress pill already says", () => {
    const tbd = application("Birch", { is_waiting: false, interviews: [interview("u", { at: null, completed: false, title: "Onsite" })] });
    render(<ApplicationList applications={[tbd]} />);
    expect(within(cell("Birch", 2)).getByText("Onsite")).toBeInTheDocument();
    expect(within(cell("Birch", 2)).queryByText("Date TBD")).not.toBeInTheDocument();
    expect(cell("Birch", 0)).not.toHaveTextContent(/Onsite\s*·/);
  });

  it("stacks a phone's row: role · Location, progress, then Next", () => {
    const hybrid = { ...applied, location: "hybrid" as const, office_days: 3 };
    render(<ApplicationList applications={[hybrid]} />);
    const first = cell("Acme", 0);
    expect(within(first).getByText("Engineer")).toHaveTextContent("Engineer · Hybrid - 3x a week");
    expect(within(first).getByText("Applied · 19 days")).toBeInTheDocument();
  });

  it("marks each completed interview without showing or counting its interview notes", () => {
    const app = application("Birch", {
      is_waiting: true,
      interviews: [
        interview("a", { at: "2026-10-01T15:00:00Z", completed: true, how_it_went: "Asked about caching." }),
        interview("b", { at: "2026-10-08T15:00:00Z", completed: true, how_it_went: "Pairing exercise." }),
        interview("c", { at: "2026-10-15T15:00:00Z", completed: true }),
      ],
    });
    render(<ApplicationList applications={[app]} />);
    // The progress column and its phone-width copy under the role.
    expect(screen.getAllByText("3 of 3 interviews completed")).toHaveLength(2);
    expect(screen.queryByText(/Asked about caching/)).not.toBeInTheDocument();
    expect(screen.queryByText(/with notes/)).not.toBeInTheDocument();
  });

  it("shows a Closed row's outcome in Next, but not an Offer's, which progress already says", () => {
    render(<ApplicationList applications={[offer]} />);
    render(<ApplicationList applications={[rejected]} shown="closed" />);
    expect(within(cell("Umbrella", 2)).getByText("Rejected")).toBeInTheDocument();
    expect(within(within(row("Cedar")).getAllByRole("cell")[2]).getByText("—")).toBeInTheDocument();
  });

  it("shows the location as text, or a dash", () => {
    const hybrid = { ...applied, location: "hybrid" as const, office_days: 3 };
    render(<ApplicationList applications={[hybrid, offer]} />);
    expect(within(row("Acme")).getByText("Hybrid - 3x a week")).toBeInTheDocument();
    expect(within(row("Cedar")).getAllByRole("cell")[3]).toHaveTextContent("—");
  });

  it("links a row to its application's page", () => {
    render(<ApplicationList applications={all} linked />);
    expect(screen.getByRole("link", { name: /^Open Birch\b/ })).toHaveAttribute("href", "/applications/Birch");
  });

  it("has no controls on a row besides its link and Next's tooltip, and ends a linked row in a decorative chevron", () => {
    render(<ApplicationList applications={all} linked />);
    for (const button of screen.queryAllByRole("button")) expect(button).toHaveAttribute("data-slot", "tooltip-trigger");
    expect(screen.getAllByRole("link", { name: /^Open/ }).map((link) => link.textContent)).toEqual([
      expect.stringMatching(/^Open Birch/),
      expect.stringMatching(/^Open Dune/),
      expect.stringMatching(/^Open Acme/),
      expect.stringMatching(/^Open Cedar/),
    ]);
    expect(within(row("Acme")).getAllByRole("cell").at(-1)).not.toBeEmptyDOMElement();
  });

  it("has no chevron on a row that isn't linked", () => {
    render(<ApplicationList applications={all} />);
    expect(within(row("Acme")).getAllByRole("cell").at(-1)).toBeEmptyDOMElement();
  });

  it("is a single labelled picture when decorative", () => {
    render(<ApplicationList applications={all} decorative />);
    expect(screen.getByRole("img", { name: "Applications ordered as Interview scheduled, Waiting, Applied, Offer" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("ApplicationListSkeleton", () => {
  it("hides its shapes from assistive technology", () => {
    // Skeleton shapes are aria-hidden, with no role or text, so this checks the DOM itself.
    // eslint-disable-next-line testing-library/no-node-access -- see above
    const list = render(<ApplicationListSkeleton />).container.querySelector("[aria-hidden='true']")!;
    // eslint-disable-next-line testing-library/no-node-access -- see above
    expect(list.querySelectorAll("tbody tr")).toHaveLength(4);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
