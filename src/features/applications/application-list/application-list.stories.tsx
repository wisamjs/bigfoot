import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, within } from "storybook/test";
import type { Application, Cause, InterviewCategory, Location, Outcome } from "@/lib/applications";
import { previewApplications } from "@/lib/mock-data";
import { ghostedIn } from "@/lib/reports";
import { application, interview as testInterview } from "@/test/applications";
import { dayOf, NOW, on } from "@/test/pages";
import { ApplicationList } from "@/features/applications/application-list/application-list";

// Home's applications for a job search a few weeks in, counted from the stories' fixed today
// (NOW).

/** An ISO timestamp `days` from today (negative is past), at 10:00 or 14:30 local time. */
const daysFromNow = (days: number, afternoon = false) => (afternoon ? on(days, 14, 30) : on(days, 10));

/** The interview titles these stories use, each with its category. */
const CATEGORY_OF = {
  "AI Assisted Coding Challenge": "technical",
  "BE System Design": "system_design",
  Behavioural: "culture",
  "Coding Challenge": "technical",
  "Cross-Functional Interview": "collaboration",
  "FE System Design": "system_design",
  "Hiring Manager": "hiring_manager",
  "Informal Chat": "recruiter",
  Leadership: "people_management",
  "Onsite Loop": "hiring_manager",
  "People Management": "people_management",
  "Recruiter Screen": "recruiter",
  "Strategy & Values Alignment": "decision_maker",
  Technical: "technical",
  "Technical Deep-Dive": "project_deep_dive",
} satisfies Record<string, InterviewCategory>;
type Title = keyof typeof CATEGORY_OF;

type Plan = {
  location?: Location | null;
  /** Days in office, for a Hybrid location. */
  officeDays?: number;
  appliedDaysAgo?: number;
  /** Completed interviews, oldest first: their title, and whether they have interview notes. */
  done?: (Title | [Title, "notes"])[];
  /** Upcoming interviews: their title and how many days away. */
  next?: [Title, number][];
  outcome?: Outcome | null;
  cause?: Cause | null;
  sample?: boolean;
};

/** One interview of the application `id`. */
function interview(id: string, i: number, title: Title, at: string, completed: boolean, notes = false) {
  return testInterview(`${id}-${i}`, {
    application_id: id,
    category: CATEGORY_OF[title],
    title,
    at,
    completed,
    how_it_went: notes ? "Went well; asked about trade-offs." : null,
  });
}

/** Completed interviews, spread evenly between the applied date and a few days ago. */
function completedInterviews(id: string, applied: number, done: NonNullable<Plan["done"]>) {
  return done.map((entry, i) => {
    const [title, notes] = Array.isArray(entry) ? entry : [entry];
    const daysAgo = Math.round(applied - ((i + 1) * (applied - 2)) / (done.length + 1));
    return interview(id, i, title, daysFromNow(-daysAgo, i % 2 === 1), true, Boolean(notes));
  });
}

const DEFAULT_PLAN = {
  location: "remote",
  done: [],
  next: [],
  outcome: null,
  cause: null,
  sample: false,
} satisfies Plan;

/** One application as the API returns it, with its derived fields worked out from the plan. */
function app(company: string, title: string, plan: Plan = {}): Application {
  const { location, officeDays, done, next, outcome, cause, sample, appliedDaysAgo } = { ...DEFAULT_PLAN, ...plan };
  const id = company.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const applied = appliedDaysAgo ?? 7 + done.length * 7;
  const appliedOn = dayOf(-applied);
  const completed = completedInterviews(id, applied, done);
  const upcoming = next.map(([title, days], i) => interview(id, 10 + i, title, daysFromNow(days, i % 2 === 0), false));
  const isWaiting = !outcome && upcoming.length === 0;
  return application(id, {
    company,
    title,
    location,
    office_days: officeDays ?? null,
    applied_on: appliedOn,
    status: outcome ? "closed" : "active",
    outcome,
    cause,
    interviews: [...completed, ...upcoming],
    is_waiting: isWaiting,
    waiting_since: isWaiting ? (completed.at(-1)?.at ?? appliedOn) : null,
    is_sample: sample,
  });
}

const HYBRID_2 = { location: "hybrid", officeDays: 2 } as const;
const HYBRID_3 = { location: "hybrid", officeDays: 3 } as const;

/** About thirty applications: many Applied or Waiting, most of the rest with interviews booked, two Offers, and Closed ones. */
const jobSearch: Application[] = [
  // Applied (just applied, no interview yet) or Waiting (heard nothing since the last interview).
  app("Stripe", "Software Engineer II", {
    ...HYBRID_2,
    appliedDaysAgo: 14,
  }),
  app("Shopify", "Senior Developer", {
    ...HYBRID_3,
    done: [["Recruiter Screen", "notes"]],
  }),
  app("Wealthsimple", "Senior Full-stack Developer", {
    location: "in_office",
    appliedDaysAgo: 3,
  }),
  app("Cohere", "Member of Technical Staff, Frontend", {
    ...HYBRID_3,
    appliedDaysAgo: 9,
  }),
  app("Lightspeed Commerce", "Software Developer", {
    location: "in_office",
    appliedDaysAgo: 21,
  }),
  app("Clio", "Senior Software Developer, Platform", {
    location: "in_office",
    done: ["Recruiter Screen", "Hiring Manager"],
  }),
  app("1Password", "Developer, Web Experience", { appliedDaysAgo: 1 }),
  app("Faire", "Software Engineer, Growth", {
    location: null,
    appliedDaysAgo: 30,
  }),
  app("Hootsuite", "Intermediate Frontend Developer", {
    ...HYBRID_2,
  }),

  // Interview scheduled: one or more upcoming, some far along.
  app("Notion", "Full-stack Engineer", { next: [["Recruiter Screen", 1]] }),
  app("Datadog", "Software Engineer", {
    ...HYBRID_2,
    done: [["Recruiter Screen", "notes"]],
    next: [["Technical", 2]],
  }),
  app("Figma", "Senior Engineer", {
    ...HYBRID_3,
    done: [["Recruiter Screen", "notes"], "Hiring Manager", ["Technical", "notes"]],
    next: [["Onsite Loop", 4]],
  }),
  app("Linear", "Product Engineer", {
    done: ["Informal Chat", "Recruiter Screen", ["Technical", "notes"], "FE System Design"],
    next: [["Behavioural", 3]],
  }),
  app("Airtable", "Frontend Engineer", {
    ...HYBRID_2,
    done: ["Recruiter Screen"],
    next: [["Hiring Manager", 5]],
  }),
  app("Asana", "Software Engineer", {
    ...HYBRID_3,
    done: ["Recruiter Screen", "Hiring Manager", "Coding Challenge", "Technical", "FE System Design", "Behavioural"],
    next: [
      ["Technical", 6],
      ["Leadership", 6],
    ],
  }),
  app("Okta", "Engineering Manager", {
    done: [["Recruiter Screen", "notes"], "Hiring Manager", "People Management", ["BE System Design", "notes"], "Leadership"],
    next: [
      ["Cross-Functional Interview", 8],
      ["BE System Design", 10],
    ],
  }),
  app("Vercel", "Senior Software Engineer, Next.js", {
    done: ["Recruiter Screen", ["AI Assisted Coding Challenge", "notes"]],
    next: [["Technical Deep-Dive", 2]],
  }),
  app("Ada", "Staff Frontend Engineer", {
    location: "in_office",
    done: ["Recruiter Screen"],
    next: [
      ["FE System Design", 7],
      ["Strategy & Values Alignment", 9],
      ["Hiring Manager", 12],
    ],
  }),
  app("Benevity", "Software Developer II", {
    location: "in_office",
    next: [["Informal Chat", 0]],
  }),
  app("Thinkific", "Senior Developer", {
    location: "in_office",
    done: ["Recruiter Screen"],
    next: [["Coding Challenge", 15]],
  }),

  // Offers, waiting on the job seeker's answer.
  app("Ramp", "Staff Engineer", {
    done: ["Recruiter Screen", "Hiring Manager", "Technical", "BE System Design", "Onsite Loop", "Leadership"],
    outcome: "offer",
  }),
  app("Wave", "Senior Software Engineer", {
    ...HYBRID_2,
    done: ["Recruiter Screen", ["Technical", "notes"], "Behavioural"],
    outcome: "offer",
  }),

  // Closed without an Offer: shown when the list is filtered to Closed.
  app("Atlassian", "Senior Frontend Engineer", {
    done: ["Recruiter Screen", "Technical"],
    outcome: "no_offer",
    cause: "rejected",
  }),
  app("Slack", "Software Engineer", {
    ...HYBRID_3,
    done: ["Recruiter Screen"],
    outcome: "no_offer",
    cause: "position_filled",
  }),
  app("Twilio", "Frontend Engineer", {
    location: null,
    outcome: "no_offer",
    cause: "no_open_position",
  }),
  app("Dropbox", "Senior Engineer", {
    done: ["Recruiter Screen", "Hiring Manager"],
    outcome: "no_offer",
    cause: "withdrawn",
  }),
  app("Coinbase", "Software Engineer, Payments", {
    done: [["Informal Chat", "notes"]],
    outcome: "no_offer",
    cause: "not_the_right_fit",
  }),
  app("Instacart", "Senior Software Engineer", {
    location: "in_office",
    done: ["Recruiter Screen", "Onsite Loop"],
    outcome: "no_offer",
    cause: "rejected",
  }),
  // Closed with No offer and no cause: Next says No offer.
  app("Figma", "Product Engineer", { outcome: "no_offer" }),
  app("Notion", "Frontend Engineer", { outcome: "no_offer", cause: "no_response" }),
];

const meta = {
  component: ApplicationList,
  args: { applications: jobSearch, linked: true },
  // A page around the list, as wide as Home's: the menus open inside its main landmark.
  decorators: [(Story) => <main className="max-w-6xl">{Story()}</main>],
} satisfies Meta<typeof ApplicationList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, canvas }) => {
    await expect(progressMarks(canvasElement, "Clio")).not.toHaveLength(0);
    await expect(progressMarks(canvasElement, "Clio").every((mark) => mark.classList.contains("bg-fg-success-strong"))).toBe(true);
    // Okta: five completed, the next, and one later.
    const okta = progressMarks(canvasElement, "Okta").map((mark) => mark.className);
    await expect(okta.at(-2)).toContain("bg-brand");
    await expect(okta.at(-1)).toContain("bg-line-medium");
    await expect(canvasElement.querySelector("svg.lucide-notebook-pen")).toBeNull();
    await expect(canvas.getAllByText(/^Waiting · \d+ days?$/)[0]).toHaveClass("text-fg-warning");
    // Applied ones, with no interview yet, are neutral, counted from the applied date.
    const applied = canvas.getAllByText("Applied · 1 day")[0];
    await expect(applied).toHaveClass("text-heading");
    await expect(applied).not.toHaveClass("text-fg-warning");
    await expect(canvas.queryByText("Nothing booked")).not.toBeInTheDocument();
  },
};

export const Phone: Story = {
  args: { sort: "progress", onSort: fn() },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("columnheader")).not.toBeInTheDocument();
    // No header to tap: the only buttons are Next's tooltips.
    await expect(canvas.queryAllByRole("button").every((button) => button.dataset.slot === "tooltip-trigger")).toBe(true);
    // The company is the row's heaviest text; the next interview's title is lighter.
    const okta = canvasElement.querySelector<HTMLElement>('tr[data-application-id="okta"] td:first-child')!;
    await expect(okta.querySelector("p")).toHaveClass("font-semibold");
    await expect(within(okta).getByText("Cross-Functional Interview")).toHaveClass("font-medium");
    await expect(within(okta).getByText("5 of 7")).toBeVisible();
    // Shopify's role line takes its location on a phone.
    const role = canvas.getAllByText(/^Senior Developer/).find((line) => line.closest("tr")?.textContent?.includes("Shopify"))!;
    await expect(role).toHaveTextContent("Senior Developer · Hybrid - 3x a week");
    await expect(role).toBeVisible();
  },
};

export const Closed: Story = {
  args: { shown: "closed" },
  play: async ({ canvasElement }) => {
    await expect(progressMarks(canvasElement, "Instacart")).not.toHaveLength(0);
    await expect(progressMarks(canvasElement, "Instacart").every((mark) => mark.classList.contains("bg-tone-gray-fg"))).toBe(true);
    // Next names the cause, or No offer when there is none.
    const canvas = within(canvasElement);
    const shown = (text: string) => canvas.getAllByText(text).some((element) => element.checkVisibility());
    await expect([shown("No response"), shown("No offer")]).toEqual([true, true]);
  },
};

/** An application with `tbd` Unscheduled interviews after its others: through to a round with no date yet. */
function withDateTbd(application: Application, ...titles: Title[]): Application {
  const unscheduled = titles.map((title, i) => interview(application.id, 20 + i, title, "", false));
  return {
    ...application,
    is_waiting: false,
    waiting_since: null,
    interviews: [...application.interviews, ...unscheduled.map((i) => ({ ...i, at: null }))],
  };
}

const lumenTbd = withDateTbd(app("Lumen Bio", "Engineering Manager", { done: ["Recruiter Screen", "Hiring Manager"] }), "Hiring Manager");
const northwindTbd = withDateTbd(
  app("Northwind", "Engineering Manager", { done: ["Recruiter Screen"], next: [["Onsite Loop", 11]] }),
  "Onsite Loop",
);

export const DateTbd: Story = {
  args: { applications: [...jobSearch.filter((a) => ["stripe", "ramp"].includes(a.id)), lumenTbd, northwindTbd] },
  play: async ({ canvasElement, canvas }) => {
    // Progress is drawn twice, stacked for a phone and in its column wider: one of them shows.
    await expect(canvas.getAllByText("Next round · date TBD").some((label) => label.checkVisibility())).toBe(true);
    await expect(progressMarks(canvasElement, "lumen-bio").at(-1)?.className).toContain("repeating-linear-gradient");
    await expect(progressMarks(canvasElement, "Northwind").at(-1)?.className).toContain("repeating-linear-gradient");
    const lumen = canvasElement.querySelector('tr[data-application-id="lumen-bio"] td:nth-child(3)');
    await expect(within(lumen as HTMLElement).getByText("Hiring Manager")).toBeVisible();
    await expect(within(lumen as HTMLElement).queryByText("Date TBD")).not.toBeInTheDocument();
    const northwind = canvasElement.querySelector('tr[data-application-id="northwind"] td:nth-child(3)');
    await expect(northwind).toHaveTextContent("+1 later");
    await expect(northwind).toHaveTextContent(/Onsite Loop, Hiring manager, Date TBD/);
  },
};

export const DateTbdPhone: Story = {
  args: DateTbd.args,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const lumen = canvasElement.querySelector<HTMLElement>('tr[data-application-id="lumen-bio"] td:first-child')!;
    await expect(within(lumen).getByText("Next round · date TBD")).toBeVisible();
    await expect(within(lumen).getByText("Hiring Manager")).toBeVisible();
    await expect(within(lumen).queryByText("Date TBD")).not.toBeInTheDocument();
    await expect(lumen).not.toHaveTextContent(/Hiring Manager\s*·/);
  },
};

export const ClosedWithACancelledInterview: Story = {
  args: {
    applications: [
      {
        ...lumenTbd,
        status: "closed",
        outcome: "offer",
        closed_on: lumenTbd.applied_on,
        interviews: lumenTbd.interviews.map((i) => (i.at === null ? { ...i, cancelled: true } : i)),
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const marks = progressMarks(canvasElement, "lumen-bio");
    await expect(marks.at(-1)?.className).toContain("border-dashed");
    await expect(marks.slice(0, -1).every((mark) => mark.classList.contains("bg-tone-gray-fg"))).toBe(true);
  },
};

/** A row's interview marks in its progress column. */
function progressMarks(canvasElement: HTMLElement, company: string) {
  const row = canvasElement.querySelector(`tr[data-application-id="${company.toLowerCase()}"]`);
  return [...(row?.querySelectorAll("td:nth-child(2) [data-mark]") ?? [])];
}

export const Few: Story = {
  args: {
    applications: jobSearch.filter((a) => ["stripe", "notion", "ramp"].includes(a.id)),
  },
};

export const Empty: Story = { args: { applications: [] } };

export const Sample: Story = {
  args: {
    applications: previewApplications(NOW).map((a) => ({ ...a, is_sample: true })),
  },
};

export const RowsOpenTheApplication: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button").every((button) => button.dataset.slot === "tooltip-trigger")).toBe(true);
    await expect(canvas.getAllByRole("link", { name: /^Open Stripe/ })).toHaveLength(1);
  },
};

export const JustAdded: Story = {
  args: { marked: "stripe" },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('tr[data-application-id="stripe"]');
    await expect(row).toHaveClass("bg-brand-softer");
    await expect(canvasElement.querySelectorAll("tr.bg-brand-softer")).toHaveLength(1);
  },
};

export const JustAddedPhone: Story = { ...JustAdded, globals: { viewport: { value: "mobile1", isRotated: false } } };

/** The companies in the table's rows, top to bottom. */
function rowCompanies(canvasElement: HTMLElement) {
  return [...canvasElement.querySelectorAll("tbody tr td:first-child > p:first-child")].map(
    (p) => p.textContent?.replace(/^Open /, "").split(",")[0],
  );
}

export const SortedByProgress: Story = {
  args: { sort: "progress", onSort: fn() },
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    await expect(rowCompanies(canvasElement).slice(0, 4)).toEqual(["Ramp", "Wave", "Asana", "Okta"]);
    await expect(canvas.getByRole("columnheader", { name: "Progress" })).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(canvas.getByRole("button", { name: "Location" }));
    await expect(args.onSort).toHaveBeenCalledWith("location");
  },
};

export const SortedByApplication: Story = {
  args: { sort: "application", onSort: fn() },
  play: async ({ canvasElement }) => {
    const companies = rowCompanies(canvasElement);
    await expect(companies).toEqual(companies.toSorted((a = "", b = "") => a.localeCompare(b, "en", { sensitivity: "base" })));
  },
};

export const SortedByNext: Story = { args: { sort: "next", onSort: fn() } };

export const SortedByLocation: Story = { args: { sort: "location", onSort: fn() } };

export const Decorative: Story = {
  args: { applications: previewApplications(NOW), linked: false, decorative: true },
};

/**
 * Applied this week beside two sent over a month ago with no reply: with fewer than 5 heard back,
 * past 14 days is Ghosted. Worked out from every application, as the page does.
 */
const ghostedSearch: Application[] = [
  app("1Password", "Developer, Web Experience", { appliedDaysAgo: 3 }),
  app("Kestrel", "Engineering Manager", { appliedDaysAgo: 34 }),
  app("Harrow", "Staff Engineer", { appliedDaysAgo: 21 }),
  app("Clio", "Senior Software Developer, Platform", { done: ["Recruiter Screen"] }),
];
const ghosted = ghostedIn(ghostedSearch, NOW);

export const AppliedAndGhosted: Story = {
  args: { applications: ghostedSearch, ghosted, sort: "progress", onSort: fn() },
  play: async ({ canvas, canvasElement }) => {
    // Applied, then Ghosted, the longest wait first.
    await expect(rowCompanies(canvasElement)).toEqual(["Clio", "1Password", "Kestrel", "Harrow"]);
    await expect(canvas.getAllByText("Applied · 3 days")[0]).toHaveClass("text-heading");
    await expect(canvas.getAllByText("Ghosted · 34 days")[0]).toHaveClass("text-fg-warning");
    await expect(canvas.getAllByText("Ghosted · 21 days")[0]).toBeInTheDocument();
    await expect(canvas.getAllByRole("button", { name: "Close as No response, Kestrel" })[0]).toBeInTheDocument();
    // Only Ghosted rows hold it.
    await expect(canvas.queryAllByRole("button", { name: "Close as No response, 1Password" })).toHaveLength(0);
  },
};

export const OnlyGhosted: Story = {
  args: { ...AppliedAndGhosted.args, shown: "ghosted" },
  play: async ({ canvasElement, canvas, userEvent }) => {
    await expect(rowCompanies(canvasElement)).toEqual(["Kestrel", "Harrow"]);
    // Its button sits above the row's link: a click opens the Close dialog, not the application.
    const close = canvas.getAllByRole("button", { name: "Close as No response, Harrow" }).find((b) => b.checkVisibility())!;
    await userEvent.click(close);
    await expect(within(await screen.findByRole("dialog")).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
  },
};

export const AppliedAndGhostedPhone: Story = {
  args: AppliedAndGhosted.args,
  globals: { viewport: { value: "mobile2", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expectGhostedRowFits(canvas, canvasElement);
  },
};

export const AppliedAndGhostedNarrow: Story = {
  ...AppliedAndGhostedPhone,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

async function expectGhostedRowFits(canvas: ReturnType<typeof within>, canvasElement: HTMLElement) {
  const row = canvasElement.querySelector<HTMLElement>('tr[data-application-id="kestrel"] td:first-child')!;
  const cell = row.getBoundingClientRect();
  const pill = within(row).getByText("Ghosted · 34 days");
  await expect(pill.getClientRects()).toHaveLength(1);
  await expect(pill.getBoundingClientRect().right).toBeLessThanOrEqual(cell.right);
  const close = within(row).getByRole("button", { name: "Close as No response, Kestrel" });
  await expect(close).toBeVisible();
  await expect(close.getBoundingClientRect().width).toBeGreaterThan(cell.width - 40);
  await expect(close).toHaveClass("btn-secondary");
  await expect(canvas.queryByRole("columnheader")).not.toBeInTheDocument();
}
