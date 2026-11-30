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
}));

beforeEach(() => {
  push.mockReset();
  vi.mocked(showToast).mockReset();
  vi.mocked(actions.createApplicationAction).mockReset().mockResolvedValue({ ok: true, id: "new-id" });
});

function openAdd() {
  const user = userEvent.setup();
  render(<NewApplicationForm />);
  return { user, form: screen.getByRole("form", { name: "New application" }) };
}

describe("Add application", () => {
  it("is a link from Home, which opens over the page it's on", () => {
    render(<AddApplicationLink place="card" />);
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute("href", "/applications/new");
  });

  it("asks for the company and title only: no applied date, location, job posting or salary", () => {
    const { form } = openAdd();
    expect(within(form).getByLabelText("Company")).toHaveValue("");
    expect(within(form).getByLabelText("Title")).toHaveValue("");
    expect(within(form).getAllByRole("textbox")).toHaveLength(2);
    for (const gone of [/^Applied/, /^Job posting/, /^Salary/]) expect(within(form).queryByLabelText(gone)).not.toBeInTheDocument();
    expect(within(form).queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("marks Company and Title required, once with “* Required”, each with an example", () => {
    const { form } = openAdd();
    expect(form).toHaveTextContent("* Required");
    expect(within(form).getByLabelText("Company")).toBeRequired();
    expect(within(form).getByLabelText("Title")).toBeRequired();
    expect(within(form).getByLabelText("Company")).toHaveAttribute("placeholder", "Northwind Labs");
    expect(within(form).getByLabelText("Title")).toHaveAttribute("placeholder", "Frontend Engineer");
  });

  it("adds the application, trimmed, applied today, and goes to the list with it marked", async () => {
    const { user, form } = openAdd();
    await user.type(within(form).getByLabelText("Company"), " Birch ");
    await user.type(within(form).getByLabelText("Title"), "Engineer");
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(actions.createApplicationAction).toHaveBeenCalledWith({ company: "Birch", title: "Engineer", applied_on: todayLocal() });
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

  it("names every missing field at once, and focuses the first", async () => {
    const { user, form, fill } = await openForm();
    await user.click(within(form).getByRole("button", { name: "Add application" }));

    expect(within(form).getByLabelText("Company")).toHaveFocus();
    expect(within(form).getByLabelText("Company")).toHaveAccessibleDescription("Enter the company.");
    expect(within(form).getByLabelText("Title")).toHaveAccessibleDescription("Enter the title.");
    expect(within(form).getByRole("alert")).toHaveTextContent("Enter the company. 1 more field needs fixing.");
    expect(actions.createApplicationAction).not.toHaveBeenCalled();

    // Fixing a field clears its error.
    await fill("Company", "Birch");
    expect(within(form).getByLabelText("Company")).toBeValid();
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
