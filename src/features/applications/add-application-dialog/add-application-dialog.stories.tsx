import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import {
  createApplicationAction,
  createApplicationFromLinkAction,
  createPostingAction,
  createPostingFromLinkAction,
} from "@/app/applications/actions";
import { postingProblemMessage } from "@/lib/posting-links";
import { AddApplicationDialog } from "@/features/applications/add-application-dialog/add-application-dialog";
import { DESKTOP, MOBILE, NARROW } from "@/test/pages";

// Add application over a page (BIG-283): a dialog on wide screens, a sheet on a phone. Server
// Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
const meta = {
  component: AddApplicationDialog,
  // It reads `?save=posting` (BIG-305) from the URL.
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications/new" } } },
} satisfies Meta<typeof AddApplicationDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The form inside the open dialog or sheet. */
async function form() {
  return screen.findByRole("form", { name: "New application" });
}

/** Wide screens: a dialog asking for a posting link, or the company and title. Empty. */
export const Desktop: Story = {
  ...DESKTOP,
  play: async () => {
    const dialog = await screen.findByRole("dialog", { name: "Add application" });
    await expect(within(dialog).getByRole("textbox", { name: "Posting link" })).toBeVisible();
    await expect(within(dialog).getByText(/^From Ashby or Greenhouse/)).toBeVisible();
    await expect(within(dialog).getByText("or")).toBeVisible();
    await expect(within(dialog).getByRole("textbox", { name: /^Company/ })).toBeVisible();
    await expect(within(dialog).getByRole("textbox", { name: /^Title/ })).toBeVisible();
    await expect(within(dialog).queryByText("Applied")).not.toBeInTheDocument();
    await expect(within(dialog).getByRole("button", { name: "Close" })).toBeVisible();
    // Save posting (BIG-304), secondary, to the left of the brand Add application.
    const add = within(dialog).getByRole("button", { name: "Add application" });
    const save = within(dialog).getByRole("button", { name: "Save posting" });
    await expect(save).toBeVisible();
    await expect(save.getBoundingClientRect().right).toBeLessThanOrEqual(add.getBoundingClientRect().left);
  },
};

export const DesktopLight: Story = { globals: { ...DESKTOP.globals, theme: "light" } };

/** A phone: a sheet from the bottom, with Add application across it, and Save posting under it (BIG-304). */
export const Mobile: Story = {
  ...MOBILE,
  play: async () => {
    const panel = await form();
    const add = within(panel).getByRole("button", { name: "Add application" });
    const save = within(panel).getByRole("button", { name: "Save posting" });
    await expect(add).toBeVisible();
    await expect(save).toBeVisible();
    await expect(save.getBoundingClientRect().top).toBeGreaterThanOrEqual(add.getBoundingClientRect().bottom);
    await expect(save.getBoundingClientRect().width).toBe(add.getBoundingClientRect().width);
    await expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  },
};

export const MobileLight: Story = { globals: { ...MOBILE.globals, theme: "light" } };

/** The narrowest phone, 320px. */
export const Narrow: Story = { ...NARROW };

/** The company and title, trimmed, with today as the applied date. */
export const Add: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), " Shopify ");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await waitFor(() =>
      expect(createApplicationAction).toHaveBeenCalledWith({
        company: "Shopify",
        title: "Senior Developer",
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
  },
};

/** Adding with nothing filled in asks for a link, or the company and title, and sends nothing. */
export const MissingDetails: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    const link = within(panel).getByRole("textbox", { name: "Posting link" });
    await expect(link).toHaveFocus();
    await expect(link).toHaveAccessibleDescription("Paste a posting link, or enter the company and title.");
    await expect(createApplicationAction).not.toHaveBeenCalled();
    await expect(createApplicationFromLinkAction).not.toHaveBeenCalled();
  },
};

/** The server refuses: the dialog stays open, with the reason beside Add application. */
export const AddFails: Story = {
  ...DESKTOP,
  beforeEach: () => {
    mocked(createApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Shopify");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await expect(await within(panel).findByText(/Couldn’t reach Bigfoot’s server/)).toBeVisible();
  },
};

/** A long company wraps in its field's error and in the sheet, never cut off. */
export const LongTextMobile: Story = {
  ...MOBILE,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Northern Lights Software Engineering Co-operative");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await expect(within(panel).getByRole("alert")).toHaveTextContent("Enter the title.");
  },
};

// The posting link (BIG-284).

const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";

/** Pastes the link and presses Add application. */
async function addFromLink(userEvent: { click: (el: Element) => Promise<void>; paste: (text: string) => Promise<void> }) {
  const panel = await form();
  await userEvent.click(within(panel).getByRole("textbox", { name: "Posting link" }));
  await userEvent.paste(LINK);
  await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
  return panel;
}

/** The link alone adds it: the posting gives the company, title, location, and salary. */
export const AddFromLink: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    await addFromLink(userEvent);
    await waitFor(() =>
      expect(createApplicationFromLinkAction).toHaveBeenCalledWith({
        posting_url: LINK,
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
  },
};

/** While it reads the posting: “Reading the posting…”, with Add application aria-disabled. */
export const Reading: Story = {
  ...DESKTOP,
  beforeEach: () => {
    mocked(createApplicationFromLinkAction).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ userEvent }) => {
    const panel = await addFromLink(userEvent);
    await expect(await within(panel).findByText("Reading the posting…")).toBeVisible();
    await expect(within(panel).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
  },
};

/** A link and a typed company and title: the typed ones win over the posting's. */
export const Typed: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Posting link" }));
    await userEvent.paste(LINK);
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Dunder Mifflin Paper");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Engineering Manager");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await waitFor(() =>
      expect(createApplicationFromLinkAction).toHaveBeenCalledWith(
        expect.objectContaining({ posting_url: LINK, company: "Dunder Mifflin Paper", title: "Engineering Manager" }),
      ),
    );
  },
};

/** A story whose link gives no posting for `problem`: why, under the link, in place of its hint, focused. */
function linkError(problem: Parameters<typeof postingProblemMessage>[0], viewport: Pick<Story, "globals"> = DESKTOP): Story {
  const message = postingProblemMessage(problem);
  return {
    ...viewport,
    beforeEach: () => {
      mocked(createApplicationFromLinkAction).mockResolvedValue({ ok: false, error: message, fieldErrors: { posting_url: message } });
    },
    play: async ({ userEvent }) => {
      const panel = await addFromLink(userEvent);
      const link = within(panel).getByRole("textbox", { name: "Posting link" });
      await waitFor(() => expect(link).toHaveAccessibleDescription(message));
      await expect(link).toHaveFocus();
      await expect(within(panel).queryByText(/^From Ashby or Greenhouse/)).not.toBeInTheDocument();
      await expect(within(panel).getByRole("button", { name: "Add application" })).toBeVisible();
    },
  };
}

/** Not an Ashby or Greenhouse link. */
export const ErrorUnsupported: Story = linkError({ reason: "unsupported", board: null });
/** No such posting on the board: closed, removed, or a wrong id. */
export const ErrorNotFound: Story = linkError({ reason: "not_found", board: "ashby" });
/** The board didn't answer. */
export const ErrorUnreachable: Story = linkError({ reason: "unreachable", board: "greenhouse" });
/** A phone: the longest error wraps under the link, and Add application stays in reach. */
export const PhoneLinkError: Story = linkError({ reason: "not_found", board: "greenhouse" }, MOBILE);
export const PhoneLinkErrorLight: Story = { ...PhoneLinkError, globals: { ...MOBILE.globals, theme: "light" } };
/** The narrowest phone, 320px, with the longest error. */
export const NarrowLinkError: Story = linkError({ reason: "not_found", board: "greenhouse" }, NARROW);

/**
 * Opened from the postings list, or the header's Save posting (BIG-305): Save posting is the brand
 * button, the form's submit, so Enter saves a posting; Add application is secondary.
 */
const savesPosting: Story = {
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications/new", query: { save: "posting" } } } },
  play: async ({ userEvent }) => {
    const panel = await form();
    const save = within(panel).getByRole("button", { name: "Save posting" });
    const add = within(panel).getByRole("button", { name: "Add application" });
    await expect(save).toHaveClass("btn-brand");
    await expect(add).not.toHaveClass("btn-brand");
    await expect(save).toHaveAttribute("type", "submit");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Shopify");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer{Enter}");
    await waitFor(() => expect(createPostingAction).toHaveBeenCalledWith({ company: "Shopify", title: "Senior Developer" }));
    await expect(createApplicationAction).not.toHaveBeenCalled();
  },
};
export const SavesPostingDesktop: Story = { ...savesPosting, ...DESKTOP };
/** On a phone the brand Save posting spans the sheet, over Add application. */
export const SavesPostingMobile: Story = {
  ...savesPosting,
  ...MOBILE,
  play: async (context) => {
    const panel = await form();
    const save = within(panel).getByRole("button", { name: "Save posting" }).getBoundingClientRect();
    const add = within(panel).getByRole("button", { name: "Add application" }).getBoundingClientRect();
    await expect(save.bottom).toBeLessThanOrEqual(add.top);
    await expect(save.width).toBe(add.width);
    await savesPosting.play!(context);
  },
};

// Save posting (BIG-304): the same link, or company and title, saved as a posting with no applied date.

/** The company and title, trimmed, saved as a posting: no applied date. */
export const SavePosting: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), " Shopify ");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Save posting" }));
    await waitFor(() => expect(createPostingAction).toHaveBeenCalledWith({ company: "Shopify", title: "Senior Developer" }));
    await expect(createApplicationAction).not.toHaveBeenCalled();
  },
};

/** The link alone saves it, filled in from the posting. */
export const SavePostingFromLink: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Posting link" }));
    await userEvent.paste(LINK);
    await userEvent.click(within(panel).getByRole("button", { name: "Save posting" }));
    await waitFor(() => expect(createPostingFromLinkAction).toHaveBeenCalledWith({ posting_url: LINK }));
  },
};

/** While it saves typed details: “Saving…”, with both buttons aria-disabled. On a phone, both still in reach. */
export const SavingMobile: Story = {
  ...MOBILE,
  beforeEach: () => {
    mocked(createPostingAction).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Shopify");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Save posting" }));
    await expect(await within(panel).findByText("Saving…")).toBeVisible();
    await expect(within(panel).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
    await expect(within(panel).getByRole("button", { name: "Save posting" })).toHaveAttribute("aria-disabled", "true");
  },
};

/** A link that gives no posting: why, under the link, as with Add application, and nothing saved. */
export const SavePostingLinkError: Story = {
  ...DESKTOP,
  beforeEach: () => {
    const message = postingProblemMessage({ reason: "not_found", board: "ashby" });
    mocked(createPostingFromLinkAction).mockResolvedValue({ ok: false, error: message, fieldErrors: { posting_url: message } });
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Posting link" }));
    await userEvent.paste(LINK);
    await userEvent.click(within(panel).getByRole("button", { name: "Save posting" }));
    const link = within(panel).getByRole("textbox", { name: "Posting link" });
    await waitFor(() => expect(link).toHaveAccessibleDescription(/^Couldn’t find that posting on Ashby/));
    await expect(link).toHaveFocus();
  },
};
