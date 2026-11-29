import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { AddApplicationLink } from "@/features/applications/add-links/add-links";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";
import { dayWithYear, fullDayWithYear } from "@/lib/format";
import { expectNothingInjected, forgetXss, XSS_NOW, XSS_TEXT, XSS_URLS } from "@/test/xss";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// Server Actions are mocked at their module: what the form sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  createApplicationAction: vi.fn(),
}));

beforeEach(() => {
  push.mockReset();
  vi.mocked(actions.createApplicationAction).mockReset().mockResolvedValue({ ok: true, id: "new-id" });
});

function openAdd() {
  const user = userEvent.setup();
  render(<NewApplicationForm />);
  return { user, form: screen.getByRole("form", { name: "New application" }) };
}

describe("Add application", () => {
  it("is a link from Home to its own page", () => {
    render(<AddApplicationLink place="card" />);
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
  });

  it("starts empty with Applied at today, and no status, interviews, Delete or Cancel", () => {
    const { form } = openAdd();
    expect(within(form).getByLabelText("Company")).toHaveValue("");
    expect(within(form).queryByLabelText("Salary")).not.toBeInTheDocument();
    const today = dayWithYear(new Date());
    expect(within(form).getByRole("button", { name: `Applied, ${today}` })).toBeInTheDocument();
    expect(within(form).queryByLabelText("Status")).not.toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Add interview" })).not.toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Delete application" })).not.toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("marks Company, Title and Applied required, once with “* Required”, and gives every typed field an example", () => {
    const { form } = openAdd();
    expect(form).toHaveTextContent("* Required");
    expect(
      within(form)
        .getAllByText("*", { selector: "div > span" })
        .map((mark) => mark.previousElementSibling?.textContent),
    ).toEqual(["Company", "Title", "Applied"]);
    expect(within(form).getByLabelText("Company")).toBeRequired();
    for (const [label, example] of [
      ["Company", "Northwind Labs"],
      ["Title", "Frontend Engineer"],
      ["Job posting URL", "https://…"],
    ]) {
      expect(within(form).getByLabelText(label)).toHaveAttribute("placeholder", example);
    }
  });

  it("picks a location, and for Hybrid its days in office, and sends both", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    expect(within(form).queryByRole("radiogroup", { name: "Days in office" })).not.toBeInTheDocument();
    await user.click(within(form).getByRole("radio", { name: "Hybrid" }));
    await user.click(within(form).getByRole("radio", { name: "4 days a week" }));
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ location: "hybrid", office_days: 4 }));
  });

  it("creates the application from the details, trimmed, and opens its page", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), " Birch ");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith({
      company: "Birch",
      title: "Engineer",
      applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      location: null,
      office_days: null,
      posting_url: null,
    });
    expect(push).toHaveBeenCalledWith("/applications/new-id?added=1");
  });

  it("sends the applied date picked from the calendar", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: /^Applied, / }));
    const now = new Date();
    const firstDay = fullDayWithYear(new Date(now.getFullYear(), now.getMonth(), 1));
    await user.click(
      within(screen.getByRole("grid")).getByRole("button", {
        name: new RegExp(firstDay),
      }),
    );
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    expect(actions.createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ applied_on: first }));
  });

  it("stays on the page and shows why adding failed", async () => {
    vi.mocked(actions.createApplicationAction).mockResolvedValue({
      ok: false,
      error: "Company is required",
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Company is required");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("typed script (BIG-89): the Add form", () => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function openAdd() {
    const user = userEvent.setup();
    render(<NewApplicationForm />);
    const panel = screen.getByRole("form", { name: "New application" });
    /** Pastes rather than types: user-event reads braces and brackets as key names. */
    async function fill(label: string, value: string) {
      const input = within(panel).getByLabelText(label);
      await user.clear(input);
      await user.click(input);
      await user.paste(value);
    }
    return { user, panel, fill };
  }

  it.each(XSS_URLS.filter((url) => url.trim() === url))(
    "refuses Posting link %j beside the field, announced, and sends nothing",
    async (url) => {
      const { user, panel, fill } = await openAdd();
      await fill("Company", "Birch");
      await fill("Title", "Engineer");
      await fill("Job posting URL", url);
      await user.click(within(panel).getByRole("button", { name: "Add application" }));

      const field = within(panel).getByLabelText("Job posting URL");
      expect(field).toBeInvalid();
      expect(field).toHaveAccessibleDescription("Enter a link that starts with http:// or https://.");
      expect(field).toHaveFocus();
      expect(within(panel).getByRole("alert")).toHaveTextContent("Enter a link that starts with http:// or https://.");
      expect(actions.createApplicationAction).not.toHaveBeenCalled();
    },
  );

  it("names every missing or too-long field at once, and focuses the first", async () => {
    const { user, panel, fill } = await openAdd();
    await fill("Job posting URL", `https://example.com/${"x".repeat(2100)}`);
    await user.click(within(panel).getByRole("button", { name: "Add application" }));

    expect(within(panel).getByLabelText("Company")).toHaveFocus();
    expect(within(panel).getByLabelText("Company")).toHaveAccessibleDescription("Enter the company.");
    expect(within(panel).getByLabelText("Title")).toHaveAccessibleDescription("Enter the title.");
    expect(within(panel).getByRole("alert")).toHaveTextContent("Enter the company. 1 more field needs fixing.");
    expect(actions.createApplicationAction).not.toHaveBeenCalled();

    // Fixing a field clears its error.
    await fill("Company", "Birch");
    expect(within(panel).getByLabelText("Company")).toBeValid();
  });

  it("shows field errors the Server Action finds beside their fields", async () => {
    vi.mocked(actions.createApplicationAction).mockResolvedValue({
      ok: false,
      error: "Title can be at most 200 characters.",
      fieldErrors: { title: "Title can be at most 200 characters." },
    });
    const { user, panel, fill } = await openAdd();
    await fill("Company", "Birch");
    await fill("Title", "Engineer");
    await user.click(within(panel).getByRole("button", { name: "Add application" }));
    expect(within(panel).getByLabelText("Title")).toHaveAccessibleDescription("Title can be at most 200 characters.");
  });

  it.each(XSS_TEXT)("sends %j exactly as typed, for the API to store and the pages to escape", async (payload) => {
    const { user, panel, fill } = await openAdd();
    await fill("Company", payload);
    await fill("Title", payload);
    await user.click(within(panel).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith(
      expect.objectContaining({ company: payload.trim(), title: payload.trim() }),
    );
    expectNothingInjected();
  });
});
