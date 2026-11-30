import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { showToast } from "@/components/ui";
import { AddApplicationLink } from "@/features/applications/add-links/add-links";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";
import { expectNothingInjected, forgetXss, XSS_NOW, XSS_TEXT } from "@/test/xss";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// The toast is Sonner's, whose list outlives each test: what the form shows in it, checked here.
vi.mock("@/components/ui", async (original) => ({ ...(await original<typeof import("@/components/ui")>()), showToast: vi.fn() }));

// Server Actions are mocked at their module: what the form sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  createApplicationAction: vi.fn(),
  createApplicationFromPostingAction: vi.fn(),
}));

beforeEach(() => {
  push.mockReset();
  vi.mocked(showToast).mockReset();
  vi.mocked(actions.createApplicationAction).mockReset().mockResolvedValue({ ok: true, id: "new-id" });
  vi.mocked(actions.createApplicationFromPostingAction)
    .mockReset()
    .mockResolvedValue({ ok: true, id: "new-id", company: "Dunder Mifflin", title: "Engineering Manager, Enterprise" });
});

function openAdd() {
  const user = userEvent.setup();
  // `unmount` is the dialog closing, once the list it goes to has loaded.
  const { unmount } = render(<NewApplicationForm />);
  return { user, unmount, form: screen.getByRole("form", { name: "New application" }) };
}

describe("Add application", () => {
  it("is a link from Home, which opens over the page it's on", () => {
    render(<AddApplicationLink place="card" />);
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
  });

  it("asks for a job posting link, or the company and title: no applied date, location, or salary", () => {
    const { form } = openAdd();
    expect(within(form).getByLabelText("Job posting link")).toHaveValue("");
    expect(within(form).getByLabelText("Company")).toHaveValue("");
    expect(within(form).getByLabelText("Title")).toHaveValue("");
    expect(within(form).getAllByRole("textbox")).toHaveLength(3);
    for (const gone of [/^Applied/, /^Salary/]) expect(within(form).queryByLabelText(gone)).not.toBeInTheDocument();
    expect(within(form).queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("puts the link first, with its hint, then “or”, then the company and title, none of them required alone", () => {
    const { form } = openAdd();
    const [link, company, title] = within(form).getAllByRole("textbox");
    expect(link).toHaveAccessibleName("Job posting link");
    expect(link).toHaveAccessibleDescription("From Ashby or Greenhouse. Bigfoot fills in the company, title, and location.");
    expect(within(form).getByText("or")).toBeInTheDocument();
    for (const field of [link, company, title]) expect(field).not.toBeRequired();
    expect(form).not.toHaveTextContent("* Required");
    expect(within(form).getByLabelText("Company")).toHaveAttribute("placeholder", "Northwind Labs");
    expect(within(form).getByLabelText("Title")).toHaveAttribute("placeholder", "Frontend Engineer");
  });

  it("adds the application, trimmed, applied today, and goes to the list with it marked", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), " Birch ");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith({
      company: "Birch",
      title: "Engineer",
      status: "in_progress",
      applied_on: todayLocal(),
    });
    expect(push).toHaveBeenCalledWith("/applications?added=new-id");
  });

  it("says so in a toast whose Open opens the new application's page, once the dialog has closed", async () => {
    const { user, form, unmount } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    // Not while the list it goes to loads, with the dialog still open (BIG-307).
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    expect(showToast).not.toHaveBeenCalled();
    unmount();
    expect(showToast).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: "Added Birch", description: "Engineer" }));
    // Open, drawn as the toast draws it.
    render(vi.mocked(showToast).mock.calls[0][0].action);
    expect(screen.getByRole("link", { name: "Open Birch" })).toHaveAttribute("href", "/applications/new-id");
  });

  it("adds nothing more while the list it goes to loads", async () => {
    const { user, form, unmount } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    await waitFor(() => expect(push).toHaveBeenCalledOnce());

    // The dialog is still open until the list loads: pressing again adds no second application.
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));
    expect(actions.createApplicationAction).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledOnce();
    unmount();
    expect(showToast).toHaveBeenCalledOnce();
  });

  it("says nothing when closed without adding", () => {
    const { unmount } = openAdd();
    unmount();
    expect(showToast).not.toHaveBeenCalled();
  });

  it.each([
    ["company", "Title", "Enter the company."],
    ["title", "Company", "Enter the title."],
  ])("names a missing %s beside its field, focuses it, and sends nothing", async (_, filled, message) => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText(filled), "Birch");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(within(form).getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("textbox", { description: message })).toHaveFocus();
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
  });

  it("stays open and shows why adding failed", async () => {
    vi.mocked(actions.createApplicationAction).mockResolvedValue({
      ok: false,
      error: "Couldn’t reach Bigfoot’s server. Try again.",
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(await within(form).findByText(/Couldn’t reach Bigfoot’s server/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });
});

describe("Add application from a job posting link (BIG-284)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";
  const UNSUPPORTED = "Bigfoot can only read Ashby and Greenhouse job postings. Check the link, or enter the company and title below.";
  const NOT_FOUND = "Couldn’t find that job posting on Ashby. It may have closed. Check the link, or enter the company and title below.";
  const UNREACHABLE = "Couldn’t reach Greenhouse right now. Try again, or enter the company and title below.";

  it("adds it from the link alone, trimmed, applied today, and names it as the posting does in the toast", async () => {
    const { user, form, unmount } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), ` ${LINK} `);
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationFromPostingAction).toHaveBeenCalledWith({
      posting_url: LINK,
      status: "in_progress",
      applied_on: todayLocal(),
    });
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    unmount();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Added Dunder Mifflin", description: "Engineering Manager, Enterprise" }),
    );
  });

  it("sends a typed company and title with the link, to win over the posting's", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), LINK);
    await user.type(within(form).getByLabelText("Company"), " Dunder Mifflin Paper ");
    await user.type(within(form).getByLabelText("Title"), "EM");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationFromPostingAction).toHaveBeenCalledWith({
      posting_url: LINK,
      company: "Dunder Mifflin Paper",
      title: "EM",
      status: "in_progress",
      applied_on: todayLocal(),
    });
  });

  it("says “Reading the job posting…” while it reads, with Add application aria-disabled", async () => {
    let finish: (result: { ok: false; error: string }) => void = () => {};
    vi.mocked(actions.createApplicationFromPostingAction).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(within(form).getByText("Reading the job posting…")).toBeInTheDocument();
    expect(within(form).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
    // A second press while it reads sends nothing more.
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(actions.createApplicationFromPostingAction).toHaveBeenCalledOnce();
    finish({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
    expect(await within(form).findByText(/Couldn’t reach Bigfoot’s server/)).toBeInTheDocument();
  });

  it("asks for a link, or the company and title, when nothing is filled in", async () => {
    const { user, form } = openAdd();
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    const link = within(form).getByLabelText("Job posting link");
    expect(link).toHaveFocus();
    expect(link).toHaveAccessibleDescription("Paste a job posting link, or enter the company and title.");
    expect(actions.createApplicationFromPostingAction).not.toHaveBeenCalled();
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
  });

  it.each([
    ["an unsupported link", UNSUPPORTED],
    ["a missing posting", NOT_FOUND],
    ["a board that doesn't answer", UNREACHABLE],
  ])("shows why for %s under the link, in place of its hint, and focuses it", async (_, message) => {
    vi.mocked(actions.createApplicationFromPostingAction).mockResolvedValue({
      ok: false,
      error: message,
      fieldErrors: { posting_url: message },
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), LINK);
    await user.click(within(form).getByLabelText("Company"));
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    const link = within(form).getByLabelText("Job posting link");
    await waitFor(() => expect(link).toHaveFocus());
    expect(link).toHaveAccessibleDescription(message);
    expect(link).toBeInvalid();
    expect(within(form).queryByText(/^From Ashby or Greenhouse/)).not.toBeInTheDocument();
    // Once, under the link: not again in an alert or the save status.
    expect(within(form).getAllByText(message)).toHaveLength(1);
    expect(push).not.toHaveBeenCalled();

    // Editing the link clears it, and the hint comes back.
    await user.type(link, "x");
    expect(link).toHaveAccessibleDescription(/^From Ashby or Greenhouse/);
  });
});

describe("Add to shortlist (BIG-286)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";
  const NOT_FOUND = "Couldn’t find that job posting on Ashby. It may have closed. Check the link, or enter the company and title below.";

  it("sits after Add application, a secondary button, while Enter in a field still adds the application", async () => {
    const { user, form } = openAdd();
    const buttons = within(form).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Add application", "Add to shortlist"]);
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer{Enter}");
    expect(actions.createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ status: "in_progress" }));
  });

  it("shortlists the typed company and title with no applied date, goes to the list with it marked, and says so", async () => {
    const { user, form, unmount } = openAdd();
    await user.type(within(form).getByLabelText("Company"), " Birch ");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));

    expect(actions.createApplicationAction).toHaveBeenCalledExactlyOnceWith({ company: "Birch", title: "Engineer", status: "shortlisted" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    unmount();
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Shortlisted Birch", description: "Engineer" }));
    render(vi.mocked(showToast).mock.calls[0][0].action);
    expect(screen.getByRole("link", { name: "Open Birch" })).toHaveAttribute("href", "/applications/new-id");
  });

  it("shortlists from a link alone, named as the posting does, and says “Reading the job posting…” meanwhile", async () => {
    let finish: (result: Awaited<ReturnType<typeof actions.createApplicationFromPostingAction>>) => void = () => {};
    vi.mocked(actions.createApplicationFromPostingAction).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user, form, unmount } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));

    expect(actions.createApplicationFromPostingAction).toHaveBeenCalledExactlyOnceWith({ posting_url: LINK, status: "shortlisted" });
    expect(within(form).getByText("Reading the job posting…")).toBeInTheDocument();
    for (const name of ["Add application", "Add to shortlist"]) {
      expect(within(form).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    }
    // A second press while it reads sends nothing more.
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));
    expect(actions.createApplicationFromPostingAction).toHaveBeenCalledOnce();

    finish({ ok: true, id: "new-id", company: "Dunder Mifflin", title: "Engineering Manager, Enterprise" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    unmount();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Shortlisted Dunder Mifflin", description: "Engineering Manager, Enterprise" }),
    );
  });

  it("says “Shortlisting…” while it shortlists typed details", async () => {
    vi.mocked(actions.createApplicationAction).mockReturnValue(new Promise(() => {}));
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));
    expect(within(form).getByText("Shortlisting…")).toBeInTheDocument();
  });

  it("shows why a link gave no posting under it, as Add application does, and shortlists nothing", async () => {
    vi.mocked(actions.createApplicationFromPostingAction).mockResolvedValue({
      ok: false,
      error: NOT_FOUND,
      fieldErrors: { posting_url: NOT_FOUND },
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Job posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));

    const link = within(form).getByLabelText("Job posting link");
    await waitFor(() => expect(link).toHaveFocus());
    expect(link).toHaveAccessibleDescription(NOT_FOUND);
    expect(push).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("has the same rules: a link, or the company and title", async () => {
    const { user, form } = openAdd();
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));
    expect(within(form).getByLabelText("Job posting link")).toHaveAccessibleDescription(
      "Paste a job posting link, or enter the company and title.",
    );

    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.click(within(form).getByRole("button", { name: "Add to shortlist" }));
    expect(within(form).getByLabelText("Title")).toHaveFocus();
    expect(within(form).getByLabelText("Title")).toHaveAccessibleDescription("Enter the title.");
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
    expect(actions.createApplicationFromPostingAction).not.toHaveBeenCalled();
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

  async function openForm() {
    const { user, form } = openAdd();
    /** Pastes rather than types: user-event reads braces and brackets as key names. */
    async function fill(label: string, value: string) {
      const input = within(form).getByLabelText(label);
      await user.clear(input);
      await user.click(input);
      await user.paste(value);
    }
    return { user, form, fill };
  }

  it("names the missing title beside it when only the company is filled in, and fixing it clears it", async () => {
    const { user, form, fill } = await openForm();
    await fill("Company", "Birch");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(within(form).getByLabelText("Title")).toHaveFocus();
    expect(within(form).getByLabelText("Title")).toHaveAccessibleDescription("Enter the title.");
    expect(within(form).getByLabelText("Company")).toBeValid();
    expect(within(form).getByRole("alert")).toHaveTextContent("Enter the title.");
    expect(actions.createApplicationAction).not.toHaveBeenCalled();

    await fill("Title", "Engineer");
    expect(within(form).getByLabelText("Title")).toBeValid();
  });

  it("shows field errors the Server Action finds beside their fields", async () => {
    vi.mocked(actions.createApplicationAction).mockResolvedValue({
      ok: false,
      error: "Title can be at most 200 characters.",
      fieldErrors: { title: "Title can be at most 200 characters." },
    });
    const { user, form, fill } = await openForm();
    await fill("Company", "Birch");
    await fill("Title", "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(within(form).getByLabelText("Title")).toHaveAccessibleDescription("Title can be at most 200 characters.");
  });

  it.each(XSS_TEXT)("sends %j exactly as typed, for the API to store and the pages to escape", async (payload) => {
    const { user, form, fill } = await openForm();
    await fill("Company", payload);
    await fill("Title", payload);
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith(
      expect.objectContaining({ company: payload.trim(), title: payload.trim() }),
    );
    expectNothingInjected();
  });
});
