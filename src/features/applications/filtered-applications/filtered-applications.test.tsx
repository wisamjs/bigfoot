import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { application, interview } from "@/test/applications";
import { FilteredApplications } from "@/features/applications/filtered-applications/filtered-applications";

vi.mock("next/navigation", () => import("@/test/navigation"));

afterEach(() => window.history.replaceState(null, "", "/applications"));

// jsdom draws both the wide-screen toggle group and the phone's menu button (CSS hides one), so
// the tests reach the toggle group through its label and the menu through its button.

const booked = interview("booked", { at: "2026-12-02T15:00:00Z", completed: false });
const scheduled = application("scheduled", { company: "Kestrel", is_waiting: false, waiting_since: null, interviews: [booked] });
// Waiting: each has had an interview, and has nothing ahead.
const zeta = application("zeta", {
  company: "Zeta",
  location: "in_office",
  waiting_since: "2026-11-10T15:00:00Z",
  interviews: [interview("zeta-screen", { at: "2026-11-10T15:00:00Z", completed: true })],
});
const alpha = application("alpha", {
  company: "Alpha",
  location: "remote",
  waiting_since: "2026-11-20T15:00:00Z",
  interviews: [interview("alpha-screen", { at: "2026-11-20T15:00:00Z", completed: true })],
});
const offer = application("offer", { company: "Cobalt", status: "closed", outcome: "offer", is_waiting: false });
const rejected = application("rejected", {
  company: "Umbrella",
  status: "closed",
  outcome: "no_offer",
  cause: "rejected",
  is_waiting: false,
});
const all = [scheduled, zeta, alpha, offer, rejected];

const companies = () =>
  screen.queryAllByRole("link", { name: /^Open / }).map((link) => link.textContent?.replace(/^Open /, "").split(",")[0]);
const toggleGroup = () => screen.getByRole("radiogroup", { name: "Progress" });
const status = () => screen.getAllByText(/^Showing /)[0];

function setUp(apps = all) {
  const user = userEvent.setup();
  render(<FilteredApplications applications={apps} />);
  return user;
}

describe("the applications page's list (BIG-252)", () => {
  it("offers Applied after Waiting, with its count, for applications with no interviews yet (BIG-364)", async () => {
    const fresh = application("fresh", { company: "Birch", applied_on: "2026-11-24", waiting_since: "2026-11-24" });
    const older = application("older", { company: "Aspen", applied_on: "2026-11-02", waiting_since: "2026-11-02" });
    const user = setUp([...all, older, fresh]);
    const items = within(toggleGroup()).getAllByRole("radio");
    expect(items.map((item) => item.textContent)).toEqual([
      "All 6",
      "Interview scheduled 1",
      "Waiting 2",
      "Applied 2",
      "Offer 1",
      "Closed 1",
    ]);
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Applied 2" }));
    expect(window.location.search).toBe("?progress=applied");
    expect(screen.getByRole("region", { name: "Applied applications" })).toBeInTheDocument();
    // Newest applied date first.
    expect(companies()).toEqual(["Birch", "Aspen"]);
  });

  it("shows Active applications and Offers in a card named All applications, and points to the Closed filter", () => {
    setUp();
    expect(screen.getByRole("region", { name: "All applications" })).toBeInTheDocument();
    expect(companies()).toEqual(["Cobalt", "Kestrel", "Zeta", "Alpha"]);
    expect(screen.getByText("1 Closed application isn’t shown. Pick Closed to see it.")).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Show closed" })).not.toBeInTheDocument();
  });

  it("offers All and each progress value with applications, with its count, leaving out those at zero", () => {
    setUp();
    const items = within(toggleGroup()).getAllByRole("radio");
    expect(items.map((item) => item.textContent)).toEqual(["All 4", "Interview scheduled 1", "Waiting 2", "Offer 1", "Closed 1"]);
    expect(within(toggleGroup()).getByRole("radio", { name: "All 4" })).toBeChecked();
  });

  it("filters to a progress value, in the URL, with how many show and Clear filter", async () => {
    const user = setUp();
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Waiting 2" }));
    expect(companies()).toEqual(["Zeta", "Alpha"]);
    expect(window.location.search).toBe("?progress=waiting");
    expect(screen.getByRole("region", { name: "Waiting applications" })).toBeInTheDocument();
    expect(status()).toHaveTextContent("Showing 2 of 4");
    expect(status()).toHaveAttribute("aria-live", "polite");

    await user.click(screen.getAllByRole("button", { name: "Clear filter" })[0]);
    expect(window.location.search).toBe("");
    expect(companies()).toEqual(["Cobalt", "Kestrel", "Zeta", "Alpha"]);
    expect(screen.queryByText(/^Showing /)).not.toBeInTheDocument();
  });

  it("says how many Closed applications show, without the line pointing to them", async () => {
    const user = setUp();
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Closed 1" }));
    expect(companies()).toEqual(["Umbrella"]);
    expect(status()).toHaveTextContent("Showing 1 Closed");
    expect(screen.queryByText(/isn’t shown/)).not.toBeInTheDocument();
  });

  it("adds a history entry per filter, so Back and Forward step through them", async () => {
    const user = setUp();
    const before = window.history.length;
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Waiting 2" }));
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Offer 1" }));
    expect(window.history.length).toBe(before + 2);
    expect(companies()).toEqual(["Cobalt"]);

    // Back, as the browser does it: the URL changes, then popstate. (jsdom doesn't fire it for history.back().)
    act(() => {
      window.history.replaceState(null, "", "/applications?progress=waiting");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(companies()).toEqual(["Zeta", "Alpha"]);
  });

  it("opens filtered and sorted as its URL says, and reads an unknown filter as All", () => {
    window.history.replaceState(null, "", "/applications?progress=waiting&sort=application");
    const { unmount } = render(<FilteredApplications applications={all} />);
    expect(companies()).toEqual(["Alpha", "Zeta"]);
    expect(screen.getByRole("columnheader", { name: "Application" })).toHaveAttribute("aria-sort", "ascending");
    unmount();

    window.history.replaceState(null, "", "/applications?progress=pending");
    render(<FilteredApplications applications={all} />);
    expect(companies()).toEqual(["Cobalt", "Kestrel", "Zeta", "Alpha"]);
  });

  it("keeps the filter when sorting, and the sort when filtering", async () => {
    const user = setUp();
    await user.click(within(toggleGroup()).getByRole("radio", { name: "Waiting 2" }));
    await user.click(screen.getByRole("button", { name: "Application" }));
    expect(window.location.search).toBe("?progress=waiting&sort=application");
    expect(companies()).toEqual(["Alpha", "Zeta"]);

    await user.click(within(toggleGroup()).getByRole("radio", { name: "All 4" }));
    expect(window.location.search).toBe("?sort=application");
    expect(companies()).toEqual(["Alpha", "Cobalt", "Kestrel", "Zeta"]);
  });

  it("filters from the menu button on a phone, which names the current value", async () => {
    const user = setUp();
    await user.click(screen.getByRole("button", { name: "Filter: All" }));
    const menu = screen.getByRole("menu", { name: "Filter by progress" });
    expect(
      within(menu)
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent),
    ).toEqual(["All4", "Interview scheduled1", "Waiting2", "Offer1", "Closed1"]);

    await user.click(within(menu).getByRole("menuitemradio", { name: /^Waiting/ }));
    expect(window.location.search).toBe("?progress=waiting");
    expect(screen.getByRole("button", { name: "Filter: Waiting" })).toBeInTheDocument();
  });

  it("has Bigfoot and Clear filter for a filter that matches nothing, as a stale link can pick", async () => {
    window.history.replaceState(null, "", "/applications?progress=unscheduled");
    const user = setUp();
    expect(screen.getByRole("heading", { name: "No Next round · date TBD applications right now" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    const clear = screen.getAllByRole("button", { name: "Clear filter" });
    await user.click(clear[clear.length - 1]);
    expect(window.location.search).toBe("");
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("welcomes a job seeker with no applications, with no filter, and offers the first one", () => {
    setUp([]);
    expect(screen.getByRole("heading", { name: "Your search starts here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first application" })).toHaveAttribute("href", "/applications/new");
    expect(screen.queryByRole("radiogroup", { name: "Progress" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Filter/ })).not.toBeInTheDocument();
  });

  it("marks the application just added, from ?added=<id>, and only that one (BIG-283)", () => {
    window.history.replaceState(null, "", "/applications?added=alpha");
    setUp();
    const rows = screen.getAllByRole("row").filter((row) => row.dataset.applicationId);
    const marked = rows.filter((row) => row.classList.contains("bg-brand-softer"));
    expect(marked.map((row) => row.dataset.applicationId)).toEqual(["alpha"]);
  });

  it("marks nothing without ?added", () => {
    setUp();
    expect(screen.getAllByRole("row").some((row) => row.classList.contains("bg-brand-softer"))).toBe(false);
  });
});
