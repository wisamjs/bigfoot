import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";
import {
  createApplicationAction,
  createApplicationFromLinkAction,
  createPostingAction,
  createPostingFromLinkAction,
} from "@/app/applications/actions";
import { LINK_OR_DETAILS, postingProblemMessage } from "@/lib/posting-links";
import { NewApplicationForm } from "@/features/applications/new-application-form/new-application-form";

// The form inside Add application. Server Actions are mocked
// (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
const LINK = "https://jobs.ashbyhq.com/dundermifflin/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b";

const meta = {
  component: NewApplicationForm,
  decorators: [(Story) => <div className="max-w-lg">{Story()}</div>],
} satisfies Meta<typeof NewApplicationForm>;

export default meta;
type Story = StoryObj<typeof meta>;

type Context = Parameters<NonNullable<Story["play"]>>[0];

/** Pastes the posting link and presses `button`. */
async function addFromLink({ canvas, userEvent }: Context, button = "Add application") {
  await userEvent.click(canvas.getByRole("textbox", { name: "Posting link" }));
  await userEvent.paste(LINK);
  await userEvent.click(canvas.getByRole("button", { name: button }));
}

export const Empty: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole("textbox", { name: "Posting link" });
    await expect(link).toHaveValue("");
    await expect(link).toHaveAccessibleDescription("From Ashby or Greenhouse. Bigfoot fills in the company, title, and location.");
    await expect(canvas.getByText("or")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Company" })).not.toBeRequired();
    await expect(canvas.getByRole("textbox", { name: "Title" })).not.toBeRequired();
    await expect(canvas.getByRole("combobox", { name: "Source" })).toHaveTextContent("Applied to the posting");
    await expect(canvas.getByRole("button", { name: "Add application" })).toHaveClass("btn-brand");
    await expect(canvas.getByRole("button", { name: "Save posting" })).not.toHaveClass("btn-brand");
  },
};

export const EmptyPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async (context) => {
    await Empty.play?.(context);
    // The Source Select spans the form like the text fields, and its longest choice fits.
    const { canvas, canvasElement } = context;
    const source = canvas.getByRole("combobox", { name: "Source" }).getBoundingClientRect();
    const company = canvas.getByRole("textbox", { name: "Company" }).getBoundingClientRect();
    await expect(source.width).toBeCloseTo(company.width, 0);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const FromPostingLink: Story = {
  play: async (context) => {
    await addFromLink(context);
    await waitFor(() =>
      expect(createApplicationFromLinkAction).toHaveBeenCalledWith({
        posting_url: LINK,
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        source: "posting",
      }),
    );
  },
};

export const ReadingThePosting: Story = {
  beforeEach: () => {
    mocked(createApplicationFromLinkAction).mockReturnValue(new Promise(() => {}));
  },
  play: async (context) => {
    await addFromLink(context);
    await expect(await context.canvas.findByText("Reading the posting…")).toBeVisible();
    await expect(context.canvas.getByRole("button", { name: "Add application" })).toHaveAttribute("aria-disabled", "true");
  },
};

/** A story whose link gives no posting for `problem`: why, under the link in place of its hint, focused. */
function linkError(problem: Parameters<typeof postingProblemMessage>[0]): Story {
  const message = postingProblemMessage(problem);
  return {
    beforeEach: () => {
      mocked(createApplicationFromLinkAction).mockResolvedValue({ ok: false, error: message, fieldErrors: { posting_url: message } });
    },
    play: async (context) => {
      await addFromLink(context);
      const link = context.canvas.getByRole("textbox", { name: "Posting link" });
      await waitFor(() => expect(link).toHaveAccessibleDescription(message));
      await expect(link).toHaveFocus();
      await expect(link).toHaveAttribute("aria-invalid", "true");
      // Said once, beside the link: not again in the save status.
      await expect(context.canvas.getAllByText(message)).toHaveLength(1);
    },
  };
}

export const LinkUnsupported: Story = linkError({ reason: "unsupported", board: null });
export const LinkNotFound: Story = linkError({ reason: "not_found", board: "ashby" });
export const LinkUnreachable: Story = linkError({ reason: "unreachable", board: "greenhouse" });
export const LinkErrorPhone: Story = {
  ...linkError({ reason: "not_found", board: "greenhouse" }),
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const NothingFilledIn: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add application" }));
    const link = canvas.getByRole("textbox", { name: "Posting link" });
    await expect(link).toHaveFocus();
    await expect(link).toHaveAccessibleDescription(LINK_OR_DETAILS);
    await expect(createApplicationAction).not.toHaveBeenCalled();
  },
};

export const MissingTitle: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), "Shopify");
    await userEvent.click(canvas.getByRole("button", { name: "Add application" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the title.");
    await expect(canvas.getByRole("textbox", { name: "Title" })).toHaveFocus();
  },
};

export const Add: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), " Shopify ");
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), "Senior Developer{Enter}");
    await waitFor(() =>
      expect(createApplicationAction).toHaveBeenCalledWith({
        company: "Shopify",
        title: "Senior Developer",
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        source: "posting",
      }),
    );
  },
};

export const AddAReferral: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), "Shopify");
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), "Senior Developer");
    await userEvent.click(canvas.getByRole("combobox", { name: "Source" }));
    await screen.findByRole("listbox");
    await userEvent.click(screen.getByRole("option", { name: "Referral" }));
    await userEvent.click(canvas.getByRole("button", { name: "Add application" }));
    await waitFor(() => expect(createApplicationAction).toHaveBeenCalledWith(expect.objectContaining({ source: "referral" })));
  },
};

export const AddFails: Story = {
  beforeEach: () => {
    mocked(createApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), "Shopify");
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), "Senior Developer");
    await userEvent.click(canvas.getByRole("button", { name: "Add application" }));
    await expect(await canvas.findByText(/Couldn’t reach Bigfoot’s server/)).toBeVisible();
  },
};

export const SavesPosting: Story = {
  args: { saves: "posting" },
  play: async (context) => {
    const save = context.canvas.getByRole("button", { name: "Save posting" });
    await expect(save).toHaveClass("btn-brand");
    await expect(save).toHaveAttribute("type", "submit");
    // A posting has no source until it's marked applied.
    await expect(context.canvas.queryByRole("combobox", { name: "Source" })).not.toBeInTheDocument();
    await addFromLink(context, "Save posting");
    await waitFor(() => expect(createPostingFromLinkAction).toHaveBeenCalledWith({ posting_url: LINK }));
    await expect(createPostingAction).not.toHaveBeenCalled();
  },
};

export const LongTextPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: "Company" }),
      "Northern Lights Software Engineering Co-operative of British Columbia",
    );
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), "Senior Engineering Manager, Machine Learning Platform");
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
