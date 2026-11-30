import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import type { Application } from "@/lib/applications";
import { application, interview } from "@/test/applications";
import { chooseOption } from "@/test/select";
import { richValue, typeRich } from "@/test/rich-text";
import { AddInterviewLink } from "@/features/applications/add-links/add-links";
import { NewInterviewForm } from "@/features/applications/new-interview-form/new-interview-form";
import { MarkdownView } from "@/components/ui";
import { expectNothingInjected, forgetXss, poisoned, XSS_NOW, XSS_PAIRS, XSS_TEXT } from "@/test/xss";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// Server Actions are mocked at their module: what the form sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({ createInterviewAction: vi.fn() }));

beforeEach(() => {
  push.mockReset();
  vi.mocked(actions.createInterviewAction).mockReset().mockResolvedValue({ ok: true });
});

const oak = application("oak", { company: "Oak", title: "Engineer" });
const birch = application("birch", { company: "Birch", title: "Designer" });
const cedar = application("cedar", { company: "Cedar", title: "Manager", status: "done", outcome: "rejected" });

function openAdd(applications: Application[] = [oak, birch, cedar], applicationId?: string) {
  const user = userEvent.setup();
  render(<NewInterviewForm applications={applications} applicationId={applicationId} />);
  return { user, form: screen.queryByRole("form", { name: "New interview" }) };
}

/** Picks the 15th of the shown month, and types a time when one is given. */
async function pickDate(user: ReturnType<typeof userEvent.setup>, form: HTMLElement, time?: string) {
  await user.click(within(form).getByRole("button", { name: /^Date, / }));
  await user.click(within(screen.getByRole("grid")).getByText("15"));
  if (time) await user.type(within(form).getByLabelText("Time"), time);
}

/** Fills in the first participant row: a role, and a name when one is given. */
async function meet(user: ReturnType<typeof userEvent.setup>, form: HTMLElement, role = "Recruiter", name?: string) {
  await user.type(within(form).getAllByLabelText("Role")[0], role);
  if (name) await user.type(within(form).getAllByLabelText(/^Name/)[0], name);
}

describe("Add interview", () => {
  it("is a link from Home to its own page", () => {
    render(<AddInterviewLink place="card" />);
    expect(screen.getByRole("link", { name: "Add interview" })).toHaveAttribute("href", "/interviews/new");
  });

  it("offers each application as “company · role”, In progress ones first, then Done ones under their own heading", async () => {
    const { user, form } = openAdd();
    const picker = within(form!).getByLabelText("Application");
    expect(picker).toHaveTextContent("Choose an application");
    await user.click(picker);
    const groups = within(await screen.findByRole("listbox")).getAllByRole("group");
    expect(groups.map((group) => group.firstElementChild?.textContent)).toEqual(["In progress", "Done"]);
    expect(
      within(groups[0])
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Birch · Designer", "Oak · Engineer"]);
    expect(
      within(groups[1])
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Cedar · Manager"]);
    await user.keyboard("{Escape}");
  });

  it("starts with the application it was opened for chosen", () => {
    const { form } = openAdd(undefined, "oak");
    expect(within(form!).getByLabelText("Application")).toHaveTextContent("Oak · Engineer");
  });

  it("marks application, Category, Title and Date and time required, and starts with no time", async () => {
    const { form } = openAdd();
    expect(form).toHaveTextContent("* Required");
    expect(within(form!).getByLabelText("Application")).toBeRequired();
    expect(within(form!).getByLabelText("Category")).toBeRequired();
    expect(within(form!).getByLabelText("Category")).toHaveTextContent("Recruiter");
    expect(within(form!).getByLabelText("Title")).toBeRequired();
    expect(within(form!).getByLabelText("Title")).toHaveValue("Recruiter");
    expect(within(form!).getByRole("group", { name: "Date and time" })).toBeInTheDocument();
    expect(within(form!).getByLabelText("Time")).toHaveValue("");
    const howItWent = within(form!).getByRole("textbox", { name: "How it went" });
    expect(howItWent).not.toBeRequired();
    // The editor's placeholder sits on its empty first paragraph.
    await waitFor(() =>
      expect(within(howItWent).getByText("", { selector: "p" })).toHaveAttribute("data-placeholder", expect.stringMatching(/\w/)),
    );
  });

  it("shows each missing field's error beside it, focuses the first, and saves nothing", async () => {
    const { user, form } = openAdd();
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));

    const picker = within(form!).getByLabelText("Application");
    expect(picker).toBeInvalid();
    expect(picker).toHaveAccessibleDescription("Choose the application this interview belongs to.");
    expect(picker).toHaveFocus();
    const date = within(form!).getByRole("button", { name: /^Date, / });
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(date).toHaveAccessibleDescription("Enter the date and time, or choose Date TBD.");
    expect(within(form!).getByRole("alert")).toHaveTextContent("Choose the application");
    expect(actions.createInterviewAction).not.toHaveBeenCalled();
  });

  it("adds an Unscheduled interview when Date TBD is ticked, which clears and disables the date and time", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await pickDate(user, form!, "09:00");
    const tbd = within(form!).getByRole("checkbox", { name: "Date TBD" });
    await user.click(tbd);
    expect(tbd).toBeChecked();
    expect(within(form!).getByRole("button", { name: /^Date, / })).toBeDisabled();
    expect(within(form!).getByLabelText("Time")).toBeDisabled();
    expect(within(form!).getByLabelText("Time")).toHaveValue("");
    await meet(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "oak",
      expect.objectContaining({ at: null, noDate: true, title: "Recruiter" }),
    );

    // Clearing the box gives the date and time back, empty: nothing is assumed.
    await user.click(tbd);
    expect(within(form!).getByRole("button", { name: /^Date, / })).toBeEnabled();
  });

  it("doesn't offer Date TBD for a Done application, whose interviews have a date", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await user.click(within(form!).getByRole("checkbox", { name: "Date TBD" }));
    await chooseOption(user, within(form!).getByLabelText("Application"), "Cedar · Manager");
    expect(within(form!).queryByRole("checkbox", { name: "Date TBD" })).not.toBeInTheDocument();
    expect(within(form!).getByRole("button", { name: /^Date, / })).toBeEnabled();
    await meet(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(within(form!).getByRole("button", { name: /^Date, / })).toHaveAccessibleDescription("Enter the date and time.");
    expect(actions.createInterviewAction).not.toHaveBeenCalled();
  });

  it("asks for the time when only a date is picked", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await pickDate(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));

    const time = within(form!).getByLabelText("Time");
    expect(time).toBeInvalid();
    expect(time).toHaveAccessibleDescription("Enter the time.");
    expect(time).toHaveFocus();
    expect(within(form!).getByRole("button", { name: /^Date, / })).not.toHaveAttribute("aria-invalid");
    expect(actions.createInterviewAction).not.toHaveBeenCalled();
  });

  it("opened from an application page, adds the interview and goes back to that application page", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await pickDate(user, form!, "09:00");
    await meet(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "oak",
      expect.objectContaining({ category: "recruiter", title: "Recruiter" }),
    );
    expect(push).toHaveBeenCalledExactlyOnceWith("/applications/oak");
  });

  it("opened from Home, adds the interview to the chosen application, then goes back to Home", async () => {
    const { user, form } = openAdd();
    await chooseOption(user, within(form!).getByLabelText("Application"), "Cedar · Manager");
    await chooseOption(user, within(form!).getByLabelText("Category"), "Technical");
    // The title follows the category until it's edited.
    expect(within(form!).getByLabelText("Title")).toHaveValue("Technical");
    await pickDate(user, form!, "14:30");
    await typeRich(within(form!).getByRole("textbox", { name: "How it went" }), "  Went well  ");
    await meet(user, form!, " Staff Engineer ", " Sam ");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));

    const now = new Date();
    expect(actions.createInterviewAction).toHaveBeenCalledWith("cedar", {
      category: "technical",
      title: "Technical",
      at: new Date(now.getFullYear(), now.getMonth(), 15, 14, 30).toISOString(),
      how_it_went: "Went well",
      participants: [{ role: "Staff Engineer", name: "Sam" }],
    });
    expect(push).toHaveBeenCalledWith("/home");
  });

  it("keeps a title the job seeker wrote when the category changes, and sends it trimmed", async () => {
    const { user, form } = openAdd(undefined, "oak");
    const title = within(form!).getByLabelText("Title");
    await user.clear(title);
    await user.type(title, " Retrospective System Design ");
    await chooseOption(user, within(form!).getByLabelText("Category"), "System design");
    expect(title).toHaveValue(" Retrospective System Design ");
    await pickDate(user, form!, "09:00");
    await meet(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "oak",
      expect.objectContaining({ category: "system_design", title: "Retrospective System Design" }),
    );
  });

  it("refuses an empty title, beside the field, and saves nothing", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await user.clear(within(form!).getByLabelText("Title"));
    await pickDate(user, form!, "09:00");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    const title = within(form!).getByLabelText("Title");
    expect(title).toBeInvalid();
    expect(title).toHaveAccessibleDescription("Enter the title.");
    expect(title).toHaveFocus();
    expect(actions.createInterviewAction).not.toHaveBeenCalled();
  });

  it("stays on the page and shows why adding failed", async () => {
    vi.mocked(actions.createInterviewAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server." });
    const { user, form } = openAdd(undefined, "oak");
    await pickDate(user, form!, "09:00");
    await meet(user, form!);
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server.");
    expect(push).not.toHaveBeenCalled();
  });

  it("needs someone the job seeker is meeting, and marks the row missing a role", async () => {
    const { user, form } = openAdd(undefined, "oak");
    await pickDate(user, form!, "09:00");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    const add = within(form!).getByRole("group", { name: "Who you’re meeting" });
    expect(add).toHaveAccessibleDescription("Add at least one person you’re meeting.");
    expect(within(form!).getByLabelText("Role")).toHaveFocus();

    await user.type(within(form!).getAllByLabelText(/^Name/)[0], "Dana");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    const role = within(form!).getByLabelText("Role");
    expect(role).toBeInvalid();
    expect(role).toHaveAccessibleDescription("Enter each person’s role.");
    expect(role).toHaveFocus();
    expect(actions.createInterviewAction).not.toHaveBeenCalled();
  });

  it("offers the application's people already met, and adds someone new beside them", async () => {
    const dana = { id: "p1", role: "Recruiter", name: "Dana Lee" };
    const met = application("oak", { company: "Oak", interviews: [interview("i1", { application_id: "oak", participants: [dana] })] });
    const { user, form } = openAdd([met, birch], "oak");
    await user.click(within(form!).getByRole("button", { name: "Remove person 1" }));
    await chooseOption(user, within(form!).getByLabelText("Add someone you’ve met"), /Dana Lee/);
    expect(within(form!).getByLabelText("Role")).toHaveValue("Recruiter");
    expect(form).toHaveTextContent("Changing someone you’ve met before changes them on every interview they’re in.");
    // Everyone met is in, so nobody else is offered.
    expect(within(form!).queryByLabelText("Add someone you’ve met")).not.toBeInTheDocument();
    await user.click(within(form!).getByRole("button", { name: "Add someone" }));
    expect(within(form!).getAllByLabelText("Role")[1]).toHaveFocus();
    await user.keyboard("EM");
    await pickDate(user, form!, "09:00");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "oak",
      expect.objectContaining({ participants: [dana, { role: "EM", name: null }] }),
    );
  });

  it("keeps the people typed when the application changes, as someone new", async () => {
    const dana = { id: "p1", role: "Recruiter", name: "Dana Lee" };
    const met = application("oak", { company: "Oak", interviews: [interview("i1", { application_id: "oak", participants: [dana] })] });
    const { user, form } = openAdd([met, birch], "oak");
    await user.click(within(form!).getByRole("button", { name: "Remove person 1" }));
    await chooseOption(user, within(form!).getByLabelText("Add someone you’ve met"), /Dana Lee/);
    await chooseOption(user, within(form!).getByLabelText("Application"), "Birch · Designer");
    await pickDate(user, form!, "09:00");
    await user.click(within(form!).getByRole("button", { name: "Add interview" }));
    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "birch",
      expect.objectContaining({ participants: [{ role: "Recruiter", name: "Dana Lee" }] }),
    );
  });

  it("explains that an interview needs an application, and links to Add application, when there are none", () => {
    const { form } = openAdd([]);
    expect(form).toBeNull();
    expect(screen.getByText(/An interview belongs to an application/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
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

  it("shows as text in the Add interview page's application picker", async () => {
    const user = userEvent.setup();
    render(<NewInterviewForm applications={[poisoned(payload, url)]} />);
    await user.click(screen.getByRole("combobox", { name: /^Application/ }));
    expect(await screen.findByRole("option", { name: `${payload} · ${payload}` })).toBeInTheDocument();
    expectNothingInjected();
    await user.keyboard("{Escape}");
  });
});

describe("typed script (BIG-89): the Add interview form", () => {
  beforeEach(() => {
    forgetXss();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(XSS_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(XSS_TEXT)("sends a participant %j exactly as typed, and how it went as Markdown that reads back as it", async (payload) => {
    const user = userEvent.setup();
    render(<NewInterviewForm applications={[application("birch", { company: "Birch" })]} applicationId="birch" />);
    await user.click(screen.getByRole("button", { name: /^Date, / }));
    await user.click(within(screen.getByRole("grid")).getByText("20"));
    await user.type(screen.getByLabelText("Time"), "10:00");
    // How it went holds Markdown, so the payload typed there is stored escaped (BIG-214).
    const howItWent = screen.getByRole("textbox", { name: "How it went" });
    await typeRich(howItWent, payload);
    const markdown = await richValue(howItWent);
    // Pastes rather than types: user-event reads braces and brackets as key names.
    await user.click(screen.getByLabelText("Role"));
    await user.paste(payload);
    await user.click(screen.getByLabelText(/^Name/));
    await user.paste(payload);
    await user.click(screen.getByRole("button", { name: "Add interview" }));

    expect(actions.createInterviewAction).toHaveBeenCalledWith(
      "birch",
      expect.objectContaining({
        how_it_went: markdown.trim(),
        participants: [{ role: payload.trim(), name: payload.trim() }],
      }),
    );
    render(<MarkdownView markdown={markdown} data-testid="read-back" />);
    expect(screen.getByTestId("read-back")).toHaveTextContent(payload.trim(), { normalizeWhitespace: false });
    expectNothingInjected();
  });
});
