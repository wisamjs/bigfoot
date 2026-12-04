import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { prepLookBack, type Application, type PrepLookBack } from "@/lib/applications";
import { application, interview, NO_HISTORY, posting } from "@/test/applications";
import { ApplicationEditor, PostingEditor } from "@/features/applications/application-editor/application-editor";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { expectNothingInjected, forgetXss, poisoned, XSS_NOW, XSS_PAIRS, XSS_TEXT, XSS_URLS } from "@/test/xss";

// The page guards leaving it, which needs the router.
vi.mock("next/navigation", () => import("@/test/navigation"));

// Server Actions are mocked at their module: what the page sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  createApplicationAction: vi.fn(),
  updateApplicationAction: vi.fn(),
  deleteApplicationAction: vi.fn(),
  deletePostingAction: vi.fn(),
  createInterviewAction: vi.fn(),
  updateInterviewAction: vi.fn(),
}));

/** Whether the window is as wide as a tablet or more, as matchMedia answers. */
let wide = true;

/** Today in these tests: in the month of the fixtures' dates, such as Birch's applied date. */
const NOW = new Date(2026, 10, 20, 12);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  for (const action of Object.values(actions)) {
    if (typeof action === "function") vi.mocked(action).mockReset().mockResolvedValue({ ok: true });
  }
  wide = true;
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query.includes("min-width") && wide,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const DAY = 86_400_000;
// From NOW, not the clock: fixtures such as Oak's are built when the file loads, before the clock is frozen.
const daysFromNow = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();

/** What the application page puts around the editor. */
function Editor({ app, lookBack }: { app: Application; lookBack?: PrepLookBack }) {
  return (
    <main>
      <UnsavedChanges>
        <ApplicationEditor app={app} lookBack={lookBack} usual={NO_HISTORY} process={null} />
      </UnsavedChanges>
    </main>
  );
}

function open(app: Application, { lookBack }: { lookBack?: PrepLookBack } = {}) {
  const user = userEvent.setup();
  const utils = render(<Editor app={app} lookBack={lookBack} />);
  return { user, ...utils };
}

const birch = application("birch", {
  company: "Birch",
  title: "Engineer",
  location: "remote",
  salary: "$150k",
  posting_url: "https://www.birch.test/jobs/1",
  interviews: [interview("i1", { application_id: "birch", category: "technical", title: "Technical" })],
});

/** Opens Birch with its details as fields. */
async function editBirch(app = birch) {
  const opened = open(app);
  await opened.user.click(screen.getByRole("button", { name: "Edit details" }));
  return opened;
}

const details = () => screen.getByRole("region", { name: /details$/i });

describe("the heading", () => {
  it("shows the company, then the role and location, and where the application stands", () => {
    open({ ...birch, interviews: [interview("next", { completed: false, at: daysFromNow(3) })], is_waiting: false });
    expect(screen.getByRole("heading", { level: 1, name: "Birch" })).toBeInTheDocument();
    expect(screen.getByText("Engineer · Remote")).toBeInTheDocument();
    expect(screen.getByText("Interview scheduled")).toBeInTheDocument();
  });

  it("says how long a Waiting application has waited", () => {
    open({ ...birch, waiting_since: daysFromNow(-5) });
    expect(screen.getByText(/^Waiting · 5 days$/)).toBeInTheDocument();
  });

  it("shows a Closed application's outcome", () => {
    open({ ...birch, status: "closed", outcome: "no_offer", cause: "rejected", is_waiting: false });
    expect(screen.getByText("Closed · Rejected")).toBeInTheDocument();
  });
});

describe("Close…", () => {
  it("opens the Close dialog, whose defaults close the application as No offer, today, in one save", async () => {
    const { user } = open(birch);
    await user.click(screen.getByRole("button", { name: "Close…" }));
    const dialog = await screen.findByRole("dialog", { name: "Close application" });
    await user.click(within(dialog).getByRole("button", { name: "Close application" }));
    expect(actions.updateApplicationAction).toHaveBeenCalledWith("birch", {
      status: "closed",
      outcome: "no_offer",
      cause: null,
      outcome_note: null,
      closed_on: todayLocal(),
      interviews: [],
    });
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("opens the Close dialog filled in from Edit outcome… on a Closed application", async () => {
    const { user } = open({ ...birch, status: "closed", outcome: "no_offer", cause: "rejected", closed_on: "2026-11-16" });
    await user.click(screen.getByRole("button", { name: "Edit outcome…" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit outcome" });
    expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("Rejected");
  });

  it("reopens a Closed application from ⋯", async () => {
    const { user } = open({
      ...birch,
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      closed_on: "2026-11-16",
      outcome_note: "Not now.",
    });
    await user.click(screen.getByRole("button", { name: "More actions, Birch" }));
    await user.click(screen.getByRole("menuitem", { name: "Reopen" }));
    expect(actions.updateApplicationAction).toHaveBeenCalledWith("birch", { status: "active" });
  });

  // The phone's sheet (vaul) it opens is checked by application-header.stories.tsx (PhoneMenu) in Chromium:
  // under happy-dom, vaul leaves Radix's focus guards aria-hidden, which axe here refuses.
  it("moves into ⋯ on a phone", async () => {
    wide = false;
    const { user } = open(birch);
    await user.click(screen.getByRole("button", { name: "More actions, Birch" }));
    expect(screen.getByRole("menuitem", { name: "Close…" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Reopen" })).not.toBeInTheDocument();
  });
});

describe("deleting an application", () => {
  async function askToDelete() {
    const { user } = open(birch);
    await user.click(screen.getByRole("button", { name: "More actions, Birch" }));
    expect(screen.queryByRole("menuitem", { name: "Close…" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Delete application" }));
    return { user, confirm: await screen.findByRole("alertdialog", { name: "Delete application?" }) };
  }

  it("asks for confirmation first, and Cancel keeps the application and puts focus back on ⋯", async () => {
    const { user, confirm } = await askToDelete();
    expect(confirm).toHaveTextContent("Birch, Engineer will be deleted");
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(actions.deleteApplicationAction).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More actions, Birch" })).toHaveFocus();
  });

  it("deletes once confirmed (the action then takes the job seeker to Home)", async () => {
    const { user, confirm } = await askToDelete();
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(actions.deleteApplicationAction).toHaveBeenCalledWith("birch");
  });

  it("stays on the application and says why when deleting fails", async () => {
    vi.mocked(actions.deleteApplicationAction).mockResolvedValue({ ok: false, error: "Application not found" });
    const { user, confirm } = await askToDelete();
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await within(confirm).findByRole("alert")).toHaveTextContent("Application not found");
  });
});

describe("deleting a posting", () => {
  it("asks first from ⋯, and Cancel keeps the posting and puts focus back on ⋯", async () => {
    const user = userEvent.setup();
    render(
      <main>
        <UnsavedChanges>
          <PostingEditor posting={posting("elm", { company: "Elm", title: "Designer" })} />
        </UnsavedChanges>
      </main>,
    );
    const more = screen.getByRole("button", { name: "More actions, Elm" });
    await user.click(more);
    await user.click(screen.getByRole("menuitem", { name: "Delete posting" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete posting?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(actions.deletePostingAction).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(more).toHaveFocus();
  });
});

describe("the interviews", () => {
  const oak = application("oak", {
    company: "Oak",
    is_waiting: false,
    interviews: [
      interview("screen", {
        application_id: "oak",
        category: "recruiter",
        title: "Recruiter Screen",
        at: daysFromNow(-10),
        how_it_went: "Friendly.\n\nLead with the decision next time.",
      }),
      interview("manager", {
        application_id: "oak",
        category: "hiring_manager",
        title: "Hiring Manager",
        at: daysFromNow(-3),
        how_it_went: "Went long.\n\nAsk about on-call.",
        takeaway: "Lead with the decision.",
      }),
      interview("deep", {
        application_id: "oak",
        category: "project_deep_dive",
        title: "Technical Deep-Dive",
        at: daysFromNow(2),
        completed: false,
      }),
      interview("lead", {
        application_id: "oak",
        category: "people_management",
        title: "Leadership",
        at: daysFromNow(9),
        completed: false,
      }),
    ],
  });
  const rows = () => screen.getAllByRole("link", { name: /^Open interview: / }).map((row) => row.textContent);

  it("shows the next one first, on its own, with the takeaways that apply and They asked last time", () => {
    const elm = application("elm", {
      company: "Elm Health",
      interviews: [
        interview("elm-dive", {
          application_id: "elm",
          category: "project_deep_dive",
          title: "Technical Deep-Dive",
          at: daysFromNow(-20),
          takeaway: "Draw it first.",
        }),
      ],
    });
    const asked = {
      ...oak,
      interviews: oak.interviews.map((i) => (i.id === "manager" ? { ...i, what_they_asked: "Why Oak?\nWhat would you not build?" } : i)),
    };
    open(asked, { lookBack: prepLookBack([asked, elm], asked, asked.interviews[2]) });
    const next = screen.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    expect(next).toHaveTextContent(/Next up · in 2 days/);
    const takeaways = within(within(next).getByRole("list", { name: "Takeaways for this interview" })).getAllByRole("listitem");
    expect(takeaways.map((t) => t.textContent)).toEqual([
      expect.stringMatching(/^Takeaway from Hiring Manager · .+Lead with the decision\.$/),
      "From your last Project deep-dive · Elm HealthDraw it first.",
    ]);
    expect(within(within(next).getByRole("list", { name: "They asked last time" })).getAllByRole("listitem")).toHaveLength(2);
    expect(within(next).queryByText(/Carried forward/)).not.toBeInTheDocument();
    expect(within(next).getByRole("link", { name: "Add prep notes" })).toHaveAttribute("href", "/applications/oak/interviews/deep");
  });

  it("looks back at nothing when there is nothing to look back at", () => {
    open(oak);
    const next = screen.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    expect(within(next).queryByRole("list", { name: "Takeaways for this interview" })).not.toBeInTheDocument();
    expect(within(next).queryByRole("list", { name: "They asked last time" })).not.toBeInTheDocument();
  });

  it("lists the rest under Later, then the completed ones under Completed, newest first", () => {
    open(oak);
    expect(within(screen.getByRole("list", { name: "Later" })).getAllByRole("link")).toHaveLength(1);
    expect(within(screen.getByRole("list", { name: "Completed" })).getAllByRole("link")).toHaveLength(2);
    expect(screen.queryByRole("list", { name: "Done" })).not.toBeInTheDocument();
    expect(rows()).toEqual(["Open interview: Leadership", "Open interview: Hiring Manager", "Open interview: Recruiter Screen"]);
  });

  /** The days a group lists: the items holding a list of their own, the day's rows. */
  const days = (name: string) =>
    within(screen.getByRole("list", { name }))
      .getAllByRole("listitem")
      .filter((item) => within(item).queryByRole("list") !== null);

  it("groups a day's interviews under one tile, each its time over its title, with no day written out", () => {
    const sameDay = new Date(daysFromNow(9));
    sameDay.setHours(sameDay.getHours() + 2);
    open({
      ...oak,
      interviews: [
        ...oak.interviews,
        interview("team", { application_id: "oak", title: "Team Fit", at: sameDay.toISOString(), completed: false }),
      ],
    });
    expect(days("Later")).toHaveLength(1);
    expect(within(days("Later")[0]).getAllByRole("link")).toHaveLength(2);
    expect(within(days("Later")[0]).getByText("2:00 PM")).toBeInTheDocument();
    expect(screen.queryByText(/in 9 days/)).not.toBeInTheDocument();
    // One tile per day in Completed too: the two completed interviews are on different days.
    expect(days("Completed")).toHaveLength(2);
  });

  it("marks today's day with Today, its times blue", () => {
    const today = (hour: number) => new Date(2026, 10, 20, hour).toISOString();
    open({
      ...oak,
      interviews: [
        interview("early", { application_id: "oak", title: "Early Chat", at: today(14), completed: false }),
        interview("late", { application_id: "oak", title: "Late Chat", at: today(16), completed: false }),
      ],
    });
    const later = screen.getByRole("list", { name: "Later" });
    expect(within(later).getByText("Today")).toBeInTheDocument();
    expect(within(later).getByText("4:00 PM")).toHaveClass("text-tone-blue-fg");
  });

  it("puts the Unscheduled ones under one TBD tile, with no time", () => {
    open({
      ...oak,
      interviews: [
        ...oak.interviews,
        interview("final", { application_id: "oak", title: "Final", at: null, completed: false }),
        interview("offer", { application_id: "oak", title: "Offer Chat", at: null, completed: false }),
      ],
    });
    const tbd = days("Later").at(-1)!;
    expect(within(tbd).getByText("TBD")).toBeInTheDocument();
    expect(within(tbd).getAllByRole("link")).toHaveLength(2);
    expect(within(tbd).queryByText(/AM|PM/)).not.toBeInTheDocument();
  });

  it("puts the Cancelled ones under Cancelled: the undated under one dashed tile, the dated on their days, with their interview notes (BIG-367)", () => {
    open({
      ...oak,
      status: "closed",
      outcome: "no_offer",
      cause: "withdrawn",
      interviews: [
        ...oak.interviews.filter((i) => i.completed),
        interview("onsite", {
          application_id: "oak",
          title: "Onsite",
          at: null,
          cancelled: true,
          completed: false,
          how_it_went: "Called off on the day.",
        }),
        interview("exec", { application_id: "oak", title: "Executive Chat", at: null, cancelled: true, completed: false }),
        interview("panel", { application_id: "oak", title: "Panel", at: "2026-12-10T15:00:00Z", cancelled: true, completed: false }),
      ],
    });
    const cancelled = days("Cancelled");
    expect(cancelled).toHaveLength(2);
    expect(within(cancelled[0]).getByRole("link", { name: /Panel/ })).toBeInTheDocument();
    expect(within(cancelled[1]).getAllByRole("link")).toHaveLength(2);
    expect(screen.getByText("Called off on the day.")).toBeInTheDocument();
  });

  it("shows a completed interview's notes in full", () => {
    open(oak);
    expect(screen.getByText("Went long.")).toBeInTheDocument();
    expect(screen.getByText("Ask about on-call.", { selector: "li p" })).toBeInTheDocument();
  });

  it("shows the next one's prep notes instead of Add prep notes once it has some", () => {
    open({ ...oak, interviews: oak.interviews.map((i) => (i.id === "deep" ? { ...i, prep_notes: "Bring the migration story." } : i)) });
    const next = screen.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    expect(within(next).getByRole("heading", { name: "Prep notes" })).toBeInTheDocument();
    expect(within(next).getByText("Bring the migration story.")).toBeInTheDocument();
    expect(within(next).queryByRole("link", { name: "Add prep notes" })).not.toBeInTheDocument();
  });

  it("never asks for interview notes on the next one, which hasn't happened yet", () => {
    open(oak);
    const next = screen.getByRole("region", { name: "Round 3 · Technical Deep-Dive" });
    expect(within(next).queryByText(/Interview notes/)).not.toBeInTheDocument();
  });

  it("strips them by date, counting the completed ones", () => {
    open(oak);
    expect(within(screen.getByRole("list", { name: "Interviews by date" })).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("2 of 4 interviews completed")).toBeInTheDocument();
  });

  it("opens each interview's page from its segment", () => {
    open(oak);
    const segments = within(screen.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");
    expect(segments).toHaveLength(4);
    expect(segments[0]).toHaveAttribute("href", "/applications/oak/interviews/screen");
    expect(segments.some((link) => link.hasAttribute("aria-current"))).toBe(false);
  });

  it("strips completed interviews green while Active and grey once Closed (BIG-177)", () => {
    const bars = () =>
      within(screen.getByRole("list", { name: "Interviews by date" }))
        .getAllByRole("listitem")
        // eslint-disable-next-line testing-library/no-node-access -- the bar is decoration (aria-hidden) inside the segment's link, with no role or text to query by.
        .map((segment) => segment.firstElementChild?.firstElementChild?.firstElementChild);
    const { unmount } = open(oak);
    expect(bars().filter((bar) => bar?.classList.contains("bg-fg-success-strong"))).toHaveLength(2);
    expect(bars().filter((bar) => bar?.classList.contains("bg-tone-gray-fg"))).toHaveLength(0);
    unmount();
    open({ ...oak, status: "closed", outcome: "no_offer", cause: "rejected" });
    expect(bars().filter((bar) => bar?.classList.contains("bg-tone-gray-fg"))).toHaveLength(2);
    expect(bars().filter((bar) => bar?.classList.contains("bg-fg-success-strong"))).toHaveLength(0);
  });

  it("opens the Add interview page with this application chosen", () => {
    open(oak);
    expect(screen.getByRole("link", { name: "Add interview" })).toHaveAttribute("href", "/interviews/new?application=oak");
  });

  it("shows Bigfoot and a first Add interview when there are none", () => {
    open({ ...oak, interviews: [], is_waiting: true });
    expect(screen.getByRole("heading", { name: "No interviews yet" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Add interview" })).toHaveLength(1);
    expect(screen.queryByRole("list", { name: "Interviews by date" })).not.toBeInTheDocument();
  });
});

describe("the details", () => {
  it("show as text, with the salary hidden behind Reveal and the posting's host as a link", async () => {
    const { user } = open(birch);
    expect(details()).not.toHaveTextContent("$150k");
    expect(within(details()).getByRole("link", { name: /birch\.test/ })).toHaveAttribute("target", "_blank");
    await user.click(within(details()).getByRole("button", { name: "Reveal salary" }));
    expect(details()).toHaveTextContent("$150k");
  });

  it("offer an add link for each empty one, which opens its field", async () => {
    const { user } = open({ ...birch, salary: null, posting_url: null });
    expect(within(details()).getByRole("button", { name: "Add posting link" })).toBeInTheDocument();
    expect(within(details()).queryByRole("button", { name: "Reveal salary" })).not.toBeInTheDocument();
    await user.click(within(details()).getByRole("button", { name: "Add salary" }));
    await waitFor(() => expect(screen.getByLabelText("Salary")).toHaveFocus());
  });

  it("become fields, company and title included, with the salary masked until Show", async () => {
    const { user } = await editBirch();
    expect(screen.getByRole("heading", { name: "Edit details" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^Company/ })).toHaveValue("Birch");
    expect(screen.getByRole("textbox", { name: /^Title/ })).toHaveValue("Engineer");
    const salary = screen.getByLabelText("Salary");
    expect(salary).toHaveAttribute("type", "password");
    expect(salary).toHaveValue("$150k");
    await user.click(screen.getByRole("button", { name: "Show salary" }));
    expect(salary).toHaveAttribute("type", "text");
  });

  it("save each when it's left, trimmed, with a cleared optional one as empty", async () => {
    const { user } = await editBirch();
    const company = screen.getByRole("textbox", { name: /^Company/ });
    await user.clear(company);
    await user.type(company, "  Birch Labs ");
    expect(actions.updateApplicationAction).not.toHaveBeenCalled();
    await user.tab();
    expect(actions.updateApplicationAction).toHaveBeenLastCalledWith("birch", { company: "Birch Labs" });

    await user.clear(screen.getByLabelText("Salary"));
    await user.tab();
    expect(actions.updateApplicationAction).toHaveBeenLastCalledWith("birch", { salary: null });
  });

  it("refuse an empty Company beside it, keep what was typed, send nothing, and stay open on Done", async () => {
    const { user } = await editBirch();
    const company = screen.getByRole("textbox", { name: /^Company/ });
    await user.clear(company);
    await user.tab();
    expect(company).toBeInvalid();
    expect(actions.updateApplicationAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(company).toHaveFocus();
  });

  it("go back to text on Done, with focus on the edit button", async () => {
    const { user } = await editBirch();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("textbox", { name: /^Company/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit details" })).toHaveFocus();
  });

  it("save the location as soon as it's picked, and clear it when the picked one is picked again", async () => {
    const { user } = await editBirch();
    const location = screen.getByRole("radiogroup", { name: "Location" });
    expect(within(location).getByRole("radio", { name: "Remote" })).toBeChecked();
    await user.click(within(location).getByRole("radio", { name: "In-office" }));
    expect(actions.updateApplicationAction).toHaveBeenLastCalledWith("birch", { location: "in_office" });
    await user.click(within(location).getByRole("radio", { name: "In-office" }));
    expect(actions.updateApplicationAction).toHaveBeenLastCalledWith("birch", { location: null });
  });

  it("ask for days in office only for Hybrid, and save them with it", async () => {
    const { user } = await editBirch();
    expect(screen.queryByRole("radiogroup", { name: "Days in office" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Hybrid" }));
    await user.click(screen.getByRole("radio", { name: "3 days a week" }));
    expect(actions.updateApplicationAction).toHaveBeenLastCalledWith("birch", { location: "hybrid", office_days: 3 });
  });

  it("send nothing for a detail left unchanged", async () => {
    const { user } = await editBirch();
    await user.click(screen.getByLabelText("Posting link"));
    await user.tab();
    expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  });

  it("save the applied date when it's picked", async () => {
    const { user } = await editBirch();
    await user.click(screen.getByRole("button", { name: /^Applied/ }));
    await user.click(within(screen.getByRole("grid")).getByText("15"));
    expect(actions.updateApplicationAction).toHaveBeenCalledWith("birch", { applied_on: "2026-11-15" });
  });

  it("refuse a Posting link that isn't http or https, and send nothing", async () => {
    const { user } = await editBirch({ ...birch, posting_url: null });
    await user.type(screen.getByLabelText("Posting link"), "ftp://x.test");
    await user.tab();
    expect(screen.getByLabelText("Posting link")).toBeInvalid();
    expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  });

  it("keep a detail being typed in when another one's save lands", async () => {
    const { user, rerender } = await editBirch({ ...birch, posting_url: null });
    await user.type(screen.getByLabelText("Posting link"), "https://birch.test");
    rerender(<Editor app={{ ...birch, posting_url: null, location: "in_office" }} />);
    expect(screen.getByLabelText("Posting link")).toHaveValue("https://birch.test");
    expect(screen.getByRole("radio", { name: "In-office" })).toBeChecked();
  });

  it("show why a save failed, with each detail's status beside it", async () => {
    vi.mocked(actions.updateApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server." });
    const { user } = await editBirch();
    await user.click(screen.getByRole("radio", { name: "In-office" }));
    expect(await screen.findByRole("button", { name: "Retry, Location" })).toBeInTheDocument();
  });

  it("show Saved beside the detail that saved", async () => {
    const { user } = await editBirch();
    await user.click(screen.getByRole("radio", { name: "In-office" }));
    await waitFor(() =>
      expect(
        within(details())
          .getAllByRole("status")
          .map((s) => s.textContent),
      ).toContain("Location: Saved"),
    );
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

  it("shows as text on the application page, with no Posting link", () => {
    render(<ApplicationEditor app={poisoned(payload, url)} usual={NO_HISTORY} process={null} />);
    expect(screen.getByRole("heading", { level: 1, name: payload.trim() })).toBeInTheDocument();
    // The next interview's notes show on its card; the salary once revealed.
    expect(screen.getAllByText(payload.trim().split("\n")[0], { exact: false }).length).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole("button", { name: "Reveal salary" }));
    expect(screen.queryByRole("link", { name: /new tab/ })).not.toBeInTheDocument();
    expectNothingInjected();
  });

  it("shows as text in a Closed application's outcome card and Details", () => {
    const app = poisoned(payload, url);
    const closed = {
      ...app,
      status: "closed" as const,
      outcome: "no_offer" as const,
      cause: "rejected" as const,
      closed_on: "2026-11-02",
      outcome_note: payload,
      interviews: [{ ...app.interviews[0], completed: true, takeaway: payload }],
    };
    render(<ApplicationEditor app={closed} usual={NO_HISTORY} process={null} />);
    // The outcome note in quotes and the takeaway, both under the outcome card.
    const outcome = screen.getByRole("region", { name: "Rejected" });
    expect(within(outcome).getAllByText(payload.trim().split("\n")[0], { exact: false })).toHaveLength(2);
    expectNothingInjected();
  });
});

describe("typed script (BIG-89): the edit forms on the application page", () => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const birch = application("birch", {
    company: "Birch",
    is_waiting: false,
    interviews: [interview("i1", { application_id: "birch", at: new Date(2026, 10, 20, 10, 0).toISOString(), completed: false })],
  });

  async function openBirch() {
    const user = userEvent.setup();
    render(<ApplicationEditor app={birch} usual={NO_HISTORY} process={null} />);
    await user.click(screen.getByRole("button", { name: "Edit details" }));
    /** Pastes rather than types: user-event reads braces and brackets as key names. */
    async function fill(label: string | RegExp, value: string) {
      const input = screen.getByLabelText(label);
      await user.clear(input);
      await user.click(input);
      await user.paste(value);
    }
    return { user, fill };
  }

  it.each(XSS_URLS.filter((url) => url.trim() === url))("refuse Posting link %j beside the field, and send nothing", async (url) => {
    const { user, fill } = await openBirch();
    await fill("Posting link", url);
    await user.tab();

    const field = screen.getByLabelText("Posting link");
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Enter a link that starts with http:// or https://.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a link that starts with http:// or https://.");
    expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  });
});

describe("typed script (BIG-89): the outcome note on a Closed application's page", () => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(XSS_TEXT)("sends %j exactly as typed", async (payload) => {
    const user = userEvent.setup();
    const past = interview("i1", { application_id: "birch", at: new Date(2026, 9, 20, 10, 0).toISOString() });
    const birch = application("birch", {
      company: "Birch",
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      is_waiting: false,
      interviews: [past],
    });
    render(<ApplicationEditor app={birch} usual={NO_HISTORY} process={null} />);
    await user.click(screen.getByRole("button", { name: "Edit details" }));
    await user.click(screen.getByLabelText("Outcome note"));
    await user.paste(payload);
    await user.tab();
    expect(actions.updateApplicationAction).toHaveBeenCalledWith("birch", { outcome_note: payload.trim() });
    expectNothingInjected();
  });
});
