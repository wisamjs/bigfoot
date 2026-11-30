import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { application, interview } from "@/test/applications";
import { HomeApplications, HomeApplicationsSkeleton } from "@/features/home/home-applications/home-applications";
import { expectNothingInjected, forgetXss, poisoned, XSS_NOW, XSS_PAIRS } from "@/test/xss";

const upcoming = (id: string, at: string | null) => interview(id, { at, completed: false });
const scheduled = (id: string, company: string, at: string) =>
  application(id, { company, is_waiting: false, waiting_since: null, interviews: [upcoming(`${id}-next`, at)] });
const waiting = (id: string, company: string, since: string) => application(id, { company, waiting_since: since });
const done = (id: string, outcome: "offer" | "rejected") =>
  application(id, { company: id, status: "done", outcome, is_waiting: false, waiting_since: null });

const lumen = scheduled("lumen", "Lumen Bio", "2026-12-02T15:00:00Z");
const kestrel = scheduled("kestrel", "Kestrel AI", "2026-12-04T15:00:00Z");
const harbour = application("harbour", {
  company: "Harbour Analytics",
  title: "Senior Engineering Manager",
  is_waiting: false,
  waiting_since: null,
  interviews: [upcoming("harbour-tbd", null)],
});
const waitingApps = [
  waiting("fernway", "Fernway Health", "2026-09-01"),
  waiting("brightline", "Brightline Robotics", "2026-09-10"),
  waiting("saltmarsh", "Saltmarsh Energy", "2026-09-20"),
  waiting("quillon", "Quillon", "2026-10-01"),
];
const offer = done("Cobalt", "offer");
const rejected = done("Umbrella", "rejected");

const rows = () =>
  within(screen.getByRole("list"))
    .getAllByRole("link")
    .map((link) => [link.getAttribute("href"), link.textContent]);

describe("Home applications card", () => {
  it("is a card named by its heading, with Add application and View all", () => {
    render(<HomeApplications applications={[lumen, ...waitingApps, offer, rejected]} />);
    const card = screen.getByRole("region", { name: "Applications" });
    expect(within(card).getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
    // All counts In progress applications and Offers, as the applications list's All does.
    const viewAll = within(card).getAllByRole("link", { name: /^View all 6 applications/ });
    expect(viewAll).toHaveLength(2); // the heading's on wide screens, the foot's on a phone
    for (const link of viewAll) expect(link).toHaveAttribute("href", "/applications");
    expect(within(card).queryByRole("table")).not.toBeInTheDocument();
    expect(within(card).queryByRole("switch")).not.toBeInTheDocument();
  });

  it("has a row per progress group in progress order, leaving out empty groups and Done", () => {
    render(<HomeApplications applications={[rejected, offer, ...waitingApps, harbour, lumen, kestrel]} />);
    expect(rows()).toEqual([
      [
        "/applications?progress=scheduled",
        "Show the 2 applications with an interview scheduled. Interview scheduled · 2 Lumen Bio, Kestrel AI",
      ],
      ["/applications/harbour", "Open Harbour Analytics, Senior Engineering Manager. Next round · date TBD · 1 Harbour Analytics"],
      [
        "/applications?progress=waiting",
        "Show the 4 Waiting applications. Waiting · 4 Fernway Health, Brightline Robotics, Saltmarsh Energy +1 more",
      ],
      ["/applications/Cobalt", "Open Cobalt, Engineer. Offer · 1 Cobalt"],
    ]);
  });

  it("lists a group's names in the applications list's progress order", () => {
    render(<HomeApplications applications={[kestrel, lumen]} />);
    expect(rows()[0][1]).toMatch(/· 2 Lumen Bio, Kestrel AI$/);
  });

  it("shows each group's badge in the list's progress colour", () => {
    render(<HomeApplications applications={[lumen, ...waitingApps, offer]} />);
    expect(screen.getByText("Interview scheduled · 1")).toHaveClass("text-tone-blue-fg");
    expect(screen.getByText("Waiting · 4")).toHaveClass("text-fg-warning");
    expect(screen.getByText("Offer · 1")).toHaveClass("text-fg-success-strong");
  });

  it("welcomes a job seeker with no applications, with one brand button and no View all", () => {
    render(<HomeApplications applications={[]} />);
    expect(screen.getByRole("heading", { name: "Your search starts here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first application" })).toHaveAttribute("href", "/applications/new");
    expect(screen.queryByRole("link", { name: "Add application" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^View all/ })).not.toBeInTheDocument();
  });

  it("says every application is wrapped up when all are Done and none an Offer", () => {
    render(<HomeApplications applications={[rejected, done("Maple", "rejected")]} />);
    expect(screen.getByRole("heading", { name: "Every application is wrapped up" })).toBeInTheDocument();
    expect(screen.getByText("Add the next role you apply for, or look back at the 2 you’ve finished.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Add application" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "View all 2 Done applications" })).toHaveAttribute("href", "/applications?progress=done");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("HomeApplicationsSkeleton", () => {
  it("keeps the real heading over four group rows in skeleton shapes", () => {
    const { container } = render(<HomeApplicationsSkeleton />);
    expect(screen.getByRole("heading", { name: "Applications" })).toBeInTheDocument();
    // Skeleton shapes are aria-hidden, with no role or text, so this checks the DOM itself.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access -- see above
    expect(container.querySelectorAll("ul[aria-hidden] > li")).toHaveLength(4);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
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

  it("shows as text in the applications list, with no Posting link", () => {
    render(<HomeApplications applications={[poisoned(payload, url)]} />);
    expect(screen.getAllByText(payload, { exact: false }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /posting link/ })).not.toBeInTheDocument();
    expectNothingInjected();
  });
});
