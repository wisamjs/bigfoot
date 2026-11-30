import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { createApplicationAction, createApplicationFromPostingAction } from "@/app/applications/actions";
import { postingProblemMessage } from "@/lib/postings";
import { AddApplicationDialog } from "@/features/applications/add-application-dialog/add-application-dialog";
import { DESKTOP, MOBILE, NARROW } from "@/test/pages";

// Add application over a page (BIG-283): a dialog on wide screens, a sheet on a phone. Server
// Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
const meta = {
  component: AddApplicationDialog,
} satisfies Meta<typeof AddApplicationDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The form inside the open dialog or sheet. */
async function form() {
  return screen.findByRole("form", { name: "New application" });
}

/** Wide screens: a dialog asking for a job posting link, or the company and title. Empty. */
export const Desktop: Story = {
  ...DESKTOP,
  play: async () => {
    const dialog = await screen.findByRole("dialog", { name: "Add application" });
    await expect(within(dialog).getByRole("textbox", { name: "Job posting link" })).toBeVisible();
    await expect(within(dialog).getByText(/^From Ashby or Greenhouse/)).toBeVisible();
    await expect(within(dialog).getByText("or")).toBeVisible();
    await expect(within(dialog).getByRole("textbox", { name: /^Company/ })).toBeVisible();
    await expect(within(dialog).getByRole("textbox", { name: /^Title/ })).toBeVisible();
    await expect(within(dialog).queryByText("Applied")).not.toBeInTheDocument();
    await expect(within(dialog).getByRole("button", { name: "Close" })).toBeVisible();
    // Add to shortlist (BIG-286), secondary, to the left of the brand Add application.
    const add = within(dialog).getByRole("button", { name: "Add application" });
    const shortlist = within(dialog).getByRole("button", { name: "Add to shortlist" });
    await expect(shortlist).toBeVisible();
    await expect(shortlist.getBoundingClientRect().right).toBeLessThanOrEqual(add.getBoundingClientRect().left);
  },
};

export const DesktopLight: Story = { globals: { ...DESKTOP.globals, theme: "light" } };

/** A phone: a sheet from the bottom, with Add application across it, and Add to shortlist under it (BIG-286). */
export const Mobile: Story = {
  ...MOBILE,
  play: async () => {
    const panel = await form();
    const add = within(panel).getByRole("button", { name: "Add application" });
    const shortlist = within(panel).getByRole("button", { name: "Add to shortlist" });
    await expect(add).toBeVisible();
    await expect(shortlist).toBeVisible();
    await expect(shortlist.getBoundingClientRect().top).toBeGreaterThanOrEqual(add.getBoundingClientRect().bottom);
    await expect(shortlist.getBoundingClientRect().width).toBe(add.getBoundingClientRect().width);
    await expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  },
};

export const MobileLight: Story = { globals: { ...MOBILE.globals, theme: "light" } };

/** The narrowest phone, 320px. */
export const Narrow: Story = { ...NARROW };

/**
 * The company and title, trimmed, with today as the applied date. Until the list it goes to has
 * loaded, the dialog stays, and pressing again adds nothing more (BIG-307).
 */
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
        status: "in_progress",
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    expect(createApplicationAction).toHaveBeenCalledOnce();
  },
};

/** Adding with nothing filled in asks for a link, or the company and title, and sends nothing. */
export const MissingDetails: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    const link = within(panel).getByRole("textbox", { name: "Job posting link" });
    await expect(link).toHaveFocus();
    await expect(link).toHaveAccessibleDescription("Paste a job posting link, or enter the company and title.");
    await expect(createApplicationAction).not.toHaveBeenCalled();
    await expect(createApplicationFromPostingAction).not.toHaveBeenCalled();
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

// The job posting link (BIG-284).

const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";

/** Pastes the link and presses Add application. */
async function addFromLink(userEvent: { click: (el: Element) => Promise<void>; paste: (text: string) => Promise<void> }) {
  const panel = await form();
  await userEvent.click(within(panel).getByRole("textbox", { name: "Job posting link" }));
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
      expect(createApplicationFromPostingAction).toHaveBeenCalledWith({
        posting_url: LINK,
        status: "in_progress",
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
  },
};

/** While it reads the posting: “Reading the job posting…”, with Add application aria-disabled. */
export const Reading: Story = {
  ...DESKTOP,
  beforeEach: () => {
    mocked(createApplicationFromPostingAction).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ userEvent }) => {
    const panel = await addFromLink(userEvent);
    await expect(await within(panel).findByText("Reading the job posting…")).toBeVisible();
    await expect(within(panel).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
  },
};

/** A link and a typed company and title: the typed ones win over the posting's. */
export const Typed: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Job posting link" }));
    await userEvent.paste(LINK);
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Dunder Mifflin Paper");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Engineering Manager");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await waitFor(() =>
      expect(createApplicationFromPostingAction).toHaveBeenCalledWith(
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
      mocked(createApplicationFromPostingAction).mockResolvedValue({ ok: false, error: message, fieldErrors: { posting_url: message } });
    },
    play: async ({ userEvent }) => {
      const panel = await addFromLink(userEvent);
      const link = within(panel).getByRole("textbox", { name: "Job posting link" });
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

// Add to shortlist (BIG-286): the same link, or company and title, added Shortlisted with no applied date.

/** The company and title, trimmed, shortlisted: no applied date. */
export const Shortlist: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), " Shopify ");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add to shortlist" }));
    await waitFor(() =>
      expect(createApplicationAction).toHaveBeenCalledWith({ company: "Shopify", title: "Senior Developer", status: "shortlisted" }),
    );
  },
};

/** The link alone shortlists it, filled in from the posting. */
export const ShortlistFromLink: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Job posting link" }));
    await userEvent.paste(LINK);
    await userEvent.click(within(panel).getByRole("button", { name: "Add to shortlist" }));
    await waitFor(() => expect(createApplicationFromPostingAction).toHaveBeenCalledWith({ posting_url: LINK, status: "shortlisted" }));
  },
};

/** While it shortlists typed details: “Shortlisting…”, with both buttons aria-disabled. On a phone, both still in reach. */
export const ShortlistingMobile: Story = {
  ...MOBILE,
  beforeEach: () => {
    mocked(createApplicationAction).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Shopify");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add to shortlist" }));
    await expect(await within(panel).findByText("Shortlisting…")).toBeVisible();
    await expect(within(panel).getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
    await expect(within(panel).getByRole("button", { name: "Add to shortlist" })).toHaveAttribute("aria-disabled", "true");
  },
};

/** A link that gives no posting: why, under the link, as with Add application, and nothing shortlisted. */
export const ShortlistLinkError: Story = {
  ...DESKTOP,
  beforeEach: () => {
    const message = postingProblemMessage({ reason: "not_found", board: "ashby" });
    mocked(createApplicationFromPostingAction).mockResolvedValue({ ok: false, error: message, fieldErrors: { posting_url: message } });
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("textbox", { name: "Job posting link" }));
    await userEvent.paste(LINK);
    await userEvent.click(within(panel).getByRole("button", { name: "Add to shortlist" }));
    const link = within(panel).getByRole("textbox", { name: "Job posting link" });
    await waitFor(() => expect(link).toHaveAccessibleDescription(/^Couldn’t find that job posting on Ashby/));
    await expect(link).toHaveFocus();
  },
};
