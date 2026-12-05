import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import { showToast } from "@/components/ui";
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
  createApplicationFromLinkAction: vi.fn(),
  createPostingAction: vi.fn(),
  createPostingFromLinkAction: vi.fn(),
}));

const FROM_LINK = { ok: true, id: "new-id", company: "Dunder Mifflin", title: "Engineering Manager, Enterprise" } as const;

beforeEach(() => {
  push.mockReset();
  vi.mocked(showToast).mockReset();
  vi.mocked(actions.createApplicationAction).mockReset().mockResolvedValue({ ok: true, id: "new-id" });
  vi.mocked(actions.createApplicationFromLinkAction).mockReset().mockResolvedValue(FROM_LINK);
  vi.mocked(actions.createPostingAction).mockReset().mockResolvedValue({ ok: true, id: "new-id" });
  vi.mocked(actions.createPostingFromLinkAction).mockReset().mockResolvedValue(FROM_LINK);
});

function openAdd(saves?: "posting") {
  const user = userEvent.setup();
  render(<NewApplicationForm saves={saves} />);
  return { user, form: screen.getByRole("form", { name: "New application" }) };
}

describe("Add application", () => {
  it("asks for a posting link, or the company and title: no applied date, location, or salary", () => {
    const { form } = openAdd();
    expect(within(form).getByLabelText("Posting link")).toHaveValue("");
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
    expect(link).toHaveAccessibleName("Posting link");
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
      applied_on: todayLocal(),
      source: "posting",
    });
    expect(push).toHaveBeenCalledWith("/applications?added=new-id");
  });

  it("says so in a toast whose Open opens the new application's page", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Added Birch", description: "Engineer" })));
    // Open, drawn as the toast draws it.
    render(vi.mocked(showToast).mock.calls[0][0].action);
    expect(screen.getByRole("link", { name: "Open Birch" })).toHaveAttribute("href", "/applications/new-id");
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

describe("Add application from a posting link (BIG-284)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";
  const UNSUPPORTED = "Bigfoot can only read Ashby and Greenhouse postings. Check the link, or enter the company and title below.";
  const NOT_FOUND = "Couldn’t find that posting on Ashby. It may have closed. Check the link, or enter the company and title below.";
  const UNREACHABLE = "Couldn’t reach Greenhouse right now. Try again, or enter the company and title below.";

  it("adds it from the link alone, trimmed, applied today, and names it as the posting does in the toast", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), ` ${LINK} `);
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationFromLinkAction).toHaveBeenCalledWith({
      posting_url: LINK,
      applied_on: todayLocal(),
      source: "posting",
    });
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Added Dunder Mifflin", description: "Engineering Manager, Enterprise" }),
    );
  });

  it("sends a typed company and title with the link, to win over the posting's", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), LINK);
    await user.type(within(form).getByLabelText("Company"), " Dunder Mifflin Paper ");
    await user.type(within(form).getByLabelText("Title"), "EM");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationFromLinkAction).toHaveBeenCalledWith({
      posting_url: LINK,
      company: "Dunder Mifflin Paper",
      title: "EM",
      applied_on: todayLocal(),
      source: "posting",
    });
  });

  it("says “Reading the posting…” while it reads, with Add application aria-disabled", async () => {
    let finish: (result: { ok: false; error: string }) => void = () => {};
    vi.mocked(actions.createApplicationFromLinkAction).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(within(form).getByText("Reading the posting…")).toBeInTheDocument();
    expect(within(form).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
    // A second press while it reads sends nothing more.
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(actions.createApplicationFromLinkAction).toHaveBeenCalledOnce();
    finish({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
    expect(await within(form).findByText(/Couldn’t reach Bigfoot’s server/)).toBeInTheDocument();
  });

  it("asks for a link, or the company and title, when nothing is filled in", async () => {
    const { user, form } = openAdd();
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    const link = within(form).getByLabelText("Posting link");
    expect(link).toHaveFocus();
    expect(link).toHaveAccessibleDescription("Paste a posting link, or enter the company and title.");
    expect(actions.createApplicationFromLinkAction).not.toHaveBeenCalled();
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
  });

  it.each([
    ["an unsupported link", UNSUPPORTED],
    ["a missing posting", NOT_FOUND],
    ["a board that doesn't answer", UNREACHABLE],
  ])("shows why for %s under the link, in place of its hint, and focuses it", async (_, message) => {
    vi.mocked(actions.createApplicationFromLinkAction).mockResolvedValue({
      ok: false,
      error: message,
      fieldErrors: { posting_url: message },
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), LINK);
    await user.click(within(form).getByLabelText("Company"));
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    const link = within(form).getByLabelText("Posting link");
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

describe("Save posting (BIG-304)", () => {
  const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";
  const NOT_FOUND = "Couldn’t find that posting on Ashby. It may have closed. Check the link, or enter the company and title below.";

  it("sits after Add application, a secondary button, while Enter in a field still adds the application", async () => {
    const { user, form } = openAdd();
    const buttons = within(form).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Add application", "Save posting"]);
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer{Enter}");
    expect(actions.createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ applied_on: todayLocal() }));
    expect(actions.createPostingAction).not.toHaveBeenCalled();
  });

  it("is the brand button, the form's submit, when opened to save a posting (BIG-305), so Enter saves it", async () => {
    const { user, form } = openAdd("posting");
    const buttons = within(form).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(["Save posting", "Add application"]);
    expect(buttons[0]).toHaveAttribute("type", "submit");
    expect(buttons[1]).toHaveAttribute("type", "button");
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer{Enter}");
    expect(actions.createPostingAction).toHaveBeenCalledExactlyOnceWith({ company: "Birch", title: "Engineer" });
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
    await user.click(within(form).getByRole("button", { name: "Add application" }));
    expect(actions.createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ company: "Birch", applied_on: todayLocal() }));
  });

  it("saves the typed company and title as a posting, goes to the postings list with it marked, and says so", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), " Birch ");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Save posting" }));

    expect(actions.createPostingAction).toHaveBeenCalledExactlyOnceWith({ company: "Birch", title: "Engineer" });
    expect(actions.createApplicationAction).not.toHaveBeenCalled();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/postings?added=new-id"));
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Saved Birch", description: "Engineer" }));
    render(vi.mocked(showToast).mock.calls[0][0].action);
    expect(screen.getByRole("link", { name: "Open Birch" })).toHaveAttribute("href", "/postings/new-id");
  });

  it("saves from a link alone, named as the posting does, and says “Reading the posting…” meanwhile", async () => {
    let finish: (result: Awaited<ReturnType<typeof actions.createPostingFromLinkAction>>) => void = () => {};
    vi.mocked(actions.createPostingFromLinkAction).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Save posting" }));

    expect(actions.createPostingFromLinkAction).toHaveBeenCalledExactlyOnceWith({ posting_url: LINK });
    expect(within(form).getByText("Reading the posting…")).toBeInTheDocument();
    for (const name of ["Add application", "Save posting"]) {
      expect(within(form).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    }
    // A second press while it reads sends nothing more.
    await user.click(within(form).getByRole("button", { name: "Save posting" }));
    expect(actions.createPostingFromLinkAction).toHaveBeenCalledOnce();

    finish(FROM_LINK);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/postings?added=new-id"));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Saved Dunder Mifflin", description: "Engineering Manager, Enterprise" }),
    );
  });

  it("says “Saving…” while it saves typed details", async () => {
    vi.mocked(actions.createPostingAction).mockReturnValue(new Promise(() => {}));
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Save posting" }));
    expect(within(form).getByText("Saving…")).toBeInTheDocument();
  });

  it("shows why a link gave no posting under it, as Add application does, and saves nothing", async () => {
    vi.mocked(actions.createPostingFromLinkAction).mockResolvedValue({
      ok: false,
      error: NOT_FOUND,
      fieldErrors: { posting_url: NOT_FOUND },
    });
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Posting link"), LINK);
    await user.click(within(form).getByRole("button", { name: "Save posting" }));

    const link = within(form).getByLabelText("Posting link");
    await waitFor(() => expect(link).toHaveFocus());
    expect(link).toHaveAccessibleDescription(NOT_FOUND);
    expect(push).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("has the same rules: a link, or the company and title", async () => {
    const { user, form } = openAdd();
    await user.click(within(form).getByRole("button", { name: "Save posting" }));
    expect(within(form).getByLabelText("Posting link")).toHaveAccessibleDescription(
      "Paste a posting link, or enter the company and title.",
    );

    await user.type(within(form).getByLabelText("Company"), "Birch");
    await user.click(within(form).getByRole("button", { name: "Save posting" }));
    expect(within(form).getByLabelText("Title")).toHaveFocus();
    expect(within(form).getByLabelText("Title")).toHaveAccessibleDescription("Enter the title.");
    expect(actions.createPostingAction).not.toHaveBeenCalled();
    expect(actions.createPostingFromLinkAction).not.toHaveBeenCalled();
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
