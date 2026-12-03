import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/applications/actions";
import type { Application } from "@/lib/applications";
import { application, interview, NO_HISTORY } from "@/test/applications";
import { typeRich } from "@/test/rich-text";
import { chooseOption } from "@/test/select";
import { ApplicationEditor } from "@/features/applications/application-editor/application-editor";
import { UnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";
import { NewInterviewForm } from "@/features/applications/new-interview-form/new-interview-form";

const push = vi.fn();
// One router for the test's life, as Next.js gives; the application page prefetches its interviews.
const router = { push, prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

// Server Actions are mocked at their module: what the page sends, not how it reaches the API.
vi.mock("@/app/applications/actions", () => ({
  createApplicationAction: vi.fn(),
  updateApplicationAction: vi.fn(),
  deleteApplicationAction: vi.fn(),
  createInterviewAction: vi.fn(),
  updateInterviewAction: vi.fn(),
}));

let go: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  push.mockReset();
  for (const action of Object.values(actions)) {
    if (typeof action === "function") vi.mocked(action).mockReset().mockResolvedValue({ ok: true });
  }
  vi.mocked(actions.createApplicationAction).mockResolvedValue({
    ok: true,
    id: "new-id",
  });
  go = vi.spyOn(window.history, "go").mockImplementation(() => {});
});

afterEach(() => {
  go.mockRestore();
});

const birch = application("birch", {
  company: "Birch",
  location: "remote",
  interviews: [interview("i1", { application_id: "birch", category: "technical", title: "Technical" })],
});

/** A valid detail to type: the Posting link, which Birch has none of. */
const TYPED = "https://birch.test";

/** The application page's guarded body: the editor under UnsavedChanges. */
function Body({ app }: { app: Application }) {
  return (
    <UnsavedChanges>
      <ApplicationEditor app={app} usual={NO_HISTORY} process={null} />
    </UnsavedChanges>
  );
}

/** The page around a form: the links the guard has to catch. */
function Page({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="/home">Home</a>
      <a href="https://example.com/post">The posting</a>
      <a href="#top">Top</a>
      {children}
    </>
  );
}

function openEditor() {
  const user = userEvent.setup();
  render(
    <Page>
      <Body app={birch} />
    </Page>,
  );
  openDetails();
  return user;
}

/** Turns the Details card's text into fields, where details are typed. */
function openDetails() {
  fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
}

const PROMPT = /You have unsaved changes/;

/**
 * Whether a click on the link `name` went through: it reached the page's own handling, with
 * nothing having stopped it. The test cancels the navigation it would then start.
 */
function clickGoesThrough(name: string) {
  let reached = false;
  let stopped = true;
  const spy = (e: Event) => {
    reached = true;
    stopped = e.defaultPrevented;
    e.preventDefault();
  };
  // At the document, after the guard's capturing listener and anything it stopped.
  document.addEventListener("click", spy);
  fireEvent.click(screen.getByRole("link", { name }));
  document.removeEventListener("click", spy);
  return reached && !stopped;
}

/**
 * Whether the guard is up: closing the tab would be questioned. A cancellable `beforeunload` has
 * no side effects, unlike a click, so it can be polled while a state update is still rendering.
 */
function guardIsUp() {
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  return unload.defaultPrevented;
}

describe("leaving the application page with nothing unsaved", () => {
  it("goes straight through, and closing the tab isn't questioned", () => {
    openEditor();
    expect(clickGoesThrough("Home")).toBe(true);
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    expect(guardIsUp()).toBe(false);
  });
});

describe("leaving the application page with unsaved changes", () => {
  it("asks when a detail was typed in but not left, and the page stays", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    expect(clickGoesThrough("Home")).toBe(false);
    expect(screen.getByText(PROMPT)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("asks when a save failed, since what was typed isn't stored", async () => {
    vi.mocked(actions.updateApplicationAction).mockResolvedValue({
      ok: false,
      error: "Couldn’t save",
    });
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    await user.tab();
    await screen.findByText("Couldn’t save");
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByText(PROMPT)).toBeInTheDocument();
  });

  it("asks before the browser closes or reloads the tab", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    expect(guardIsUp()).toBe(true);
  });

  it("leaves new tabs, other sites and the same page alone", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    expect(clickGoesThrough("The posting")).toBe(true);
    expect(clickGoesThrough("Top")).toBe(true);
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });

  it("puts Keep editing in focus, keeps what was typed, and returns to the first unsaved field", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Posting link")).toHaveFocus());
    expect(screen.getByLabelText("Posting link")).toHaveValue(TYPED);
    expect(push).not.toHaveBeenCalled();
  });

  it("treats Escape as Keep editing", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  // Seen in CI: on a slow machine, leaving again before the next frame showed the prompt with
  // focus taken back to the field by Keep editing's late refocus, so Escape no longer reached it.
  it("keeps focus on Keep editing when the prompt comes back before the next frame", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    for (const frame of frames) frame(0);
    raf.mockRestore();
    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  });

  it("goes where the link led when Discard is pressed", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/home");
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });

  it("is keyboard-only: the prompt's buttons are reached and pressed without a mouse", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    await user.tab();
    expect(screen.getByRole("button", { name: "Discard" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/home");
  });

  it("goes on by itself once the save that the click started has landed", async () => {
    let finish: () => void = () => {};
    vi.mocked(actions.updateApplicationAction).mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ ok: true });
      }),
    );
    const { rerender } = render(
      <Page>
        <Body app={birch} />
      </Page>,
    );
    openDetails();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    // Clicking the link blurs the field, which starts its save; the click then finds it unsaved.
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByText(PROMPT)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    await act(async () => finish());
    rerender(
      <Page>
        <Body app={{ ...birch, posting_url: TYPED }} />
      </Page>,
    );
    await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/home"));
    expect(screen.queryByText(PROMPT)).not.toBeInTheDocument();
  });
});

describe("Back with unsaved changes", () => {
  /** The browser's popstate, as a state update the page renders. */
  function pressBack() {
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  }

  /** Counts the popstate events that get past the guard, to where Next.js would act on them. */
  function watchPopState() {
    const reached = vi.fn();
    window.addEventListener("popstate", reached);
    return {
      reached,
      stop: () => window.removeEventListener("popstate", reached),
    };
  }

  it("lets Back through when nothing is unsaved", () => {
    openEditor();
    const { reached, stop } = watchPopState();
    pressBack();
    stop();
    expect(reached).toHaveBeenCalledOnce();
    expect(go).not.toHaveBeenCalled();
  });

  it("keeps Next.js from following it, returns to the page and asks", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    const { reached, stop } = watchPopState();
    pressBack();
    expect(reached).not.toHaveBeenCalled();
    expect(go).toHaveBeenCalledExactlyOnceWith(1);
    expect(screen.getByText(PROMPT)).toBeInTheDocument();

    // The browser's own move back to the page is stopped too.
    pressBack();
    stop();
    expect(reached).not.toHaveBeenCalled();
    expect(go).toHaveBeenCalledOnce();
  });

  it("Keep editing stays on the page, and Discard goes back for real", async () => {
    const user = openEditor();
    await user.type(screen.getByLabelText("Posting link"), TYPED);
    pressBack();
    pressBack();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(go).toHaveBeenCalledOnce();

    pressBack();
    pressBack();
    go.mockClear();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(go).toHaveBeenCalledExactlyOnceWith(-1);

    const { reached, stop } = watchPopState();
    pressBack();
    stop();
    expect(reached).toHaveBeenCalledOnce();
  });
});

describe("Add application", () => {
  it("asks once any field differs from where it started, and not before", async () => {
    const user = userEvent.setup();
    render(
      <Page>
        <UnsavedChanges>
          <NewApplicationForm />
        </UnsavedChanges>
      </Page>,
    );
    expect(clickGoesThrough("Home")).toBe(true);
    await user.type(screen.getByLabelText("Company"), "Acme");
    expect(clickGoesThrough("Home")).toBe(false);
    expect(screen.getByText(PROMPT)).toBeInTheDocument();
  });

  it("brings Keep editing back to the first field that was filled in", async () => {
    const user = userEvent.setup();
    render(
      <Page>
        <UnsavedChanges>
          <NewApplicationForm />
        </UnsavedChanges>
      </Page>,
    );
    await user.type(screen.getByLabelText("Title"), "Engineer");
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  });

  it("doesn't ask about what it has just added", async () => {
    const user = userEvent.setup();
    render(
      <Page>
        <UnsavedChanges>
          <NewApplicationForm />
        </UnsavedChanges>
      </Page>,
    );
    await user.type(screen.getByLabelText("Company"), "Acme");
    await user.type(screen.getByLabelText("Title"), "Engineer");
    await user.click(screen.getByRole("button", { name: "Add application" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/applications?added=new-id"));
    // `push` is called in the same tick as the form marks itself added; the guard drops a render later.
    await waitFor(() => expect(guardIsUp()).toBe(false));
    expect(clickGoesThrough("Home")).toBe(true);
  });
});

describe("Add interview", () => {
  const apps = [birch];

  it("asks once anything is entered, but not for the application already chosen", async () => {
    render(
      <Page>
        <NewInterviewForm applications={apps} applicationId="birch" />
      </Page>,
    );
    expect(clickGoesThrough("Home")).toBe(true);
    await typeRich(screen.getByRole("textbox", { name: "How it went" }), "Prep");
    expect(clickGoesThrough("Home")).toBe(false);
    expect(screen.getByText(PROMPT)).toBeInTheDocument();
  });

  it("asks when only the application was chosen, if it wasn't chosen to begin with", async () => {
    const user = userEvent.setup();
    render(
      <Page>
        <NewInterviewForm applications={apps} />
      </Page>,
    );
    expect(clickGoesThrough("Home")).toBe(true);
    await chooseOption(user, screen.getByLabelText(/^Application/), "Birch · Engineer");
    expect(clickGoesThrough("Home")).toBe(false);
  });

  it("has nothing to lose when there are no applications", () => {
    render(
      <Page>
        <NewInterviewForm applications={[]} />
      </Page>,
    );
    expect(clickGoesThrough("Home")).toBe(true);
  });
});
