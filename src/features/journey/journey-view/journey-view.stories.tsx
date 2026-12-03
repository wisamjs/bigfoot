import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { expectBigfootClear } from "@/test/art";
import { lockAction } from "@/app/journey/[id]/actions";
import type { Journey, JourneyApplication, JourneyInterview } from "@/lib/journey";
import { dayOf, on } from "@/test/pages";
import { JourneySkeleton, JourneyView } from "@/features/journey/journey-view/journey-view";

// A share link's journey, as a viewer sees it. Times are relative to the stories' fixed now
// (NOW, through `on`), so relative days never drift; they show in the browser's time zone. Lock is
// mocked (src/app/journey/[id]/__mocks__/actions.ts).

/** Rows draw progress and Next twice, stacked for a phone and in columns wider: the ones showing. */
const showing = (elements: HTMLElement[]) => elements.filter((element) => element.checkVisibility());

function interview(title: string, category: JourneyInterview["category"], days: number, hour = 14): JourneyInterview {
  return { title, category, at: on(days, hour), completed: days < 0 };
}

/** Each company's number, as the API gives it: by first application. */
const companyNumbers = new Map<string, number>();

function application(fields: Partial<JourneyApplication> & Pick<JourneyApplication, "company" | "title">): JourneyApplication {
  if (!companyNumbers.has(fields.company)) companyNumbers.set(fields.company, companyNumbers.size + 1);
  const interviews = fields.interviews ?? [];
  const waiting = !fields.offer && interviews.every((i) => i.completed);
  return {
    company_number: companyNumbers.get(fields.company) ?? 0,
    applied_on: dayOf(-30),
    offer: false,
    is_waiting: waiting,
    waiting_since: waiting ? (interviews.at(-1)?.at ?? fields.applied_on ?? dayOf(-30)) : null,
    interviews,
    ...fields,
  };
}

const cobalt = application({
  company: "Cobalt Genomics",
  title: "Engineering Manager, Web",
  offer: true,
  interviews: [
    interview("Recruiter", "recruiter", -20),
    interview("Hiring Manager", "hiring_manager", -15),
    interview("System Design", "system_design", -10),
    interview("Leadership", "people_management", -6),
  ],
});
const tilth = application({
  company: "Tilth Agritech",
  title: "Head of Engineering",
  interviews: [interview("Hiring Manager", "hiring_manager", 1)],
});
const lumen = application({
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  interviews: [
    interview("Recruiter", "recruiter", -9),
    interview("Technical", "technical", -4),
    interview("Technical Deep-Dive", "project_deep_dive", 2, 11),
    interview("Leadership", "people_management", 9, 13),
  ],
});
const northwind = application({
  company: "Northwind Labs",
  title: "Engineering Manager, Data Products",
  interviews: [interview("Recruiter", "recruiter", -12), interview("Onsite Loop", "decision_maker", 11, 9)],
});
const fernway = application({
  company: "Fernway Health",
  title: "Engineering Manager, Platform",
  interviews: [interview("Recruiter", "recruiter", -13)],
});
const quillon = application({ company: "Quillon Learning", title: "Senior Engineering Manager", applied_on: dayOf(-5) });

const journey: Journey = {
  shared_by: "Wisam Zaghal",
  first_applied_on: dayOf(-30),
  applications: [cobalt, tilth, lumen, northwind, fernway, quillon],
  other_completed_interviews: [],
};

const meta = {
  component: JourneyView,
  args: { id: "k7Qm2x9PaB", journey },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof JourneyView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithOffers: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Wisam’s journey" })).toBeVisible();
    await expect(canvas.getByText(/^Times are in your time zone \(.+\)$/)).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Journey menu, shared by Wisam Zaghal" })).toHaveTextContent("WZ");

    const glance = within(canvas.getByRole("list", { name: "At a glance" }));
    await expect(glance.getByText("Offer to decide")).toBeVisible();
    await expect(glance.getByText("waiting to hear back")).toBeVisible();

    const next = within(canvas.getByRole("region", { name: "Hiring Manager at Tilth Agritech" }));
    await expect(next.getByText("Next interview · tomorrow")).toBeVisible();
    await expect(next.getByText(/a conversation with the person this role reports to/)).toBeVisible();

    const where = within(canvas.getByRole("region", { name: "Where things stand" }));
    // The pills name each row's group, so the groups have no heading rows of their own.
    const headers = where.getAllByRole("columnheader").map((header) => header.textContent);
    await expect(headers).toEqual(["Company", "Progress", "Next"]);
    // Fernway has had an interview, so it's Waiting; Quillon has had none, so it's Applied.
    const pills = ["Offer", "Interviewing", "Waiting · 13 days", "Applied · 5 days"];
    await expect(pills.map((text) => showing(where.getAllByText(text)).length > 0)).toEqual([true, true, true, true]);
    const once = ["Thinking it over", "2 of 4", "4 of 4", "Waiting · 13 days", "Applied · 5 days"];
    await expect(once.map((text) => showing(where.getAllByText(text)).length)).toEqual([1, 1, 1, 1, 1]);
    await expect(showing(where.getAllByText("Nothing booked yet"))).toHaveLength(2);
    // Tomorrow's interview stands out as a filled badge, not brand-pink words that read as a link.
    const soon = showing(where.getAllByText(/^Tomorrow · /))[0];
    await expect(soon.parentElement).toHaveClass("bg-brand-softer");

    await expect(canvas.getByText("Interviews")).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "After that" })).toBeVisible();
  },
};

/** What a viewer never sees on the journey: nothing that grades the job seeker. */
const NEVER_SHOWN = /heard back|rejected|no offer|ghosted|gone quiet|pass rate|forecast|target|salary|they asked|takeaway/i;

export const Charts: Story = {
  play: async ({ canvas, canvasElement }) => {
    const months = within(canvas.getByRole("region", { name: "Interviews each month" }));
    // Cobalt's 4, Lumen's 2, Northwind's 1, and Fernway's 1, at 4 companies, all in the last 30 days.
    await expect(months.getByText(/^8 interviews with 4 companies since \w+$/)).toBeVisible();
    const rounds = within(canvas.getByRole("region", { name: "How far Wisam has got" }));
    // Active applications only: Cobalt's Offer isn't listed.
    const rows = within(rounds.getByRole("list", { name: "Round reached" })).getAllByRole("listitem");
    await expect(rows.map((row) => row.textContent)).toEqual(["Lumen BioRound 2", "Fernway HealthRound 1", "Northwind LabsRound 1"]);
    await expect(canvasElement.textContent).not.toMatch(NEVER_SHOWN);
  },
};

export const ChartsPhone: Story = {
  ...Charts,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async (context) => {
    await Charts.play?.(context);
    const doc = context.canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const ChartsDark: Story = { ...Charts, globals: { theme: "dark" } };

export const BigfootLight: Story = {
  globals: { theme: "light", viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const art = canvasElement.querySelector('img[src*="bigfoot-family"]');
    await expect(art).toHaveAttribute("alt", "");
    await expect(art).toBeVisible();
  },
};

export const NoPronouns: Story = {
  play: async ({ canvasElement }) => {
    const text = canvasElement.textContent ?? "";
    await expect(text).not.toMatch(/\b(he|his|him|she|her|they|their|them)\b/i);
    await expect(text).toContain("Wisam shared this view-only page with you. Notes and prep stay private.");
  },
};

/**
 * The header: the signed-in header's Bigfoot, standing and no link, as a viewer has no Home.
 */
async function expectBigfootMark(canvasElement: HTMLElement) {
  const header = within(canvasElement.querySelector("header")!);
  await expect(canvasElement.querySelector('header img[src*="bigfoot-welcome"]')).toBeVisible();
  await expect(header.queryByRole("link")).not.toBeInTheDocument();
}

/**
 * The avatar's menu on wide screens: the app's account menu with the view-only note and who shared
 * it, then Dark mode and Lock; no Account, no Sign out.
 */
async function openMenu(canvasElement: HTMLElement) {
  await expectBigfootMark(canvasElement);
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Journey menu, shared by Wisam Zaghal" }));
  const menu = await screen.findByRole("menu");
  await expect(within(menu).getByText("View only")).toBeVisible();
  await expect(within(menu).getByText("Shared by Wisam Zaghal")).toBeVisible();
  await expect(within(menu).getByRole("menuitemcheckbox", { name: "Dark mode" })).toBeVisible();
  await expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Lock"]);
  return menu;
}

export const Menu: Story = {
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
};

export const MenuLight: Story = {
  globals: { theme: "light" },
  play: Menu.play,
};

/**
 * On a phone: Bigfoot and the three lines, on one line with no sideways scroll; the three
 * lines open the app's full-screen menu with the share info, Dark mode, and Lock, and no page rows.
 * Escape closes it again.
 */
async function expectPhoneHeader(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  await expectBigfootMark(canvasElement);
  const header = canvasElement.querySelector("header")!;
  const trigger = within(header).getByRole("button", { name: "Menu" });
  const bigfoot = header.querySelector("img")!.getBoundingClientRect();
  const lines = trigger.getBoundingClientRect();
  await expect(Math.abs(bigfoot.top + bigfoot.height / 2 - (lines.top + lines.height / 2))).toBeLessThan(2);
  await expect(within(header).queryByRole("button", { name: /^Journey menu/ })).not.toBeInTheDocument();

  await userEvent.click(trigger);
  const menu = await screen.findByRole("dialog", { name: "Menu" });
  await expect(within(menu).getByText("View only")).toBeVisible();
  await expect(within(menu).getByText("Shared by Wisam Zaghal")).toBeVisible();
  await expect(within(menu).getByRole("button", { name: "Dark mode" })).toBeVisible();
  await expect(within(menu).getByRole("button", { name: "Lock" })).toBeVisible();
  await expect(within(menu).queryByRole("navigation")).not.toBeInTheDocument();
  await expect(within(menu).queryByRole("link")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument());
}

export const PhoneLight: Story = {
  globals: { theme: "light", viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectPhoneHeader(canvasElement);
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expectPhoneHeader(canvasElement);
    // The Bigfoot family, smaller, right of the heading.
    await expectBigfootClear(canvasElement, "bigfoot-family");
    await expect(canvas.getByRole("heading", { name: "Interviews" })).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "After that" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Coming up" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("table", { name: /\d{4}$/ })).not.toBeInTheDocument();
    // Underlined at rest: phones don't hover.
    await expect(canvas.getByRole("button", { name: "Show month" })).toHaveClass("underline");
    await userEvent.click(canvas.getByRole("button", { name: "Show month" }));
    await expect(canvas.getByRole("table", { name: /\d{4}$/ })).toBeVisible();
  },
};

export const NothingBooked: Story = {
  args: { journey: { ...journey, applications: [fernway, quillon] } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Next interview/)).not.toBeInTheDocument();
    await expect(showing(canvas.getAllByText("Nothing booked yet"))).toHaveLength(2);
    await expect(canvas.getByText("Nothing else booked yet.")).toBeVisible();
  },
};

export const DateTbd: Story = {
  args: {
    journey: {
      ...journey,
      applications: [
        application({
          company: "Harbour Analytics",
          title: "Senior Engineering Manager",
          applied_on: dayOf(-20),
          is_waiting: false,
          interviews: [
            interview("Recruiter Screen", "recruiter", -10),
            { title: "Leadership", category: "people_management", at: null, completed: false },
          ],
        }),
      ],
      other_completed_interviews: [],
    },
  },
  play: async ({ canvas }) => {
    await expect(showing(canvas.getAllByText("Next round · date TBD"))).toHaveLength(1);
    await expect(showing(canvas.getAllByText("Leadership"))).toHaveLength(1);
    await expect(canvas.queryByText("Date TBD")).not.toBeInTheDocument();
    await expect(canvas.queryByText(/Next interview/)).not.toBeInTheDocument();
  },
};

export const NoApplications: Story = {
  args: { journey: { shared_by: "Wisam Zaghal", first_applied_on: null, applications: [], other_completed_interviews: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No applications active right now.")).toBeVisible();
    // With no completed interviews, neither chart.
    await expect(canvas.queryByRole("region", { name: "Interviews each month" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("region", { name: /^How far/ })).not.toBeInTheDocument();
  },
};

export const ClosedApplicationsCounted: Story = {
  args: { journey: { ...journey, applications: [], other_completed_interviews: [{ at: on(0, 0), company_number: 99 }] } },
  play: async ({ canvas }) => {
    const completed = within(canvas.getByRole("list", { name: "At a glance" })).getByText("Interview completed this month");
    await expect(completed.previousElementSibling).toHaveTextContent("1");
    // A Closed application's interview counts in the month, but it has no round to show.
    await expect(canvas.getByText(/^1 interview with 1 company since \w+$/)).toBeVisible();
    await expect(canvas.queryByRole("region", { name: /^How far/ })).not.toBeInTheDocument();
    await expect(canvas.getByText("No applications active right now.")).toBeVisible();
  },
};

export const Lock: Story = {
  play: async ({ canvasElement }) => {
    const menu = await openMenu(canvasElement);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Lock" }));
    await waitFor(() => expect(lockAction).toHaveBeenCalledWith("k7Qm2x9PaB"));
  },
};

export const Loading: Story = { render: () => <JourneySkeleton /> };
