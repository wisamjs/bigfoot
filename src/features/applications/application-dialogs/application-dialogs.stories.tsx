import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, mocked, screen, waitFor, within } from "storybook/test";
import { deleteApplicationAction, deletePostingAction } from "@/app/applications/actions";
import { application, interview, posting } from "@/test/applications";
import { on } from "@/test/pages";
import {
  DeleteApplicationDialog,
  DeleteInterviewDialog,
  DeletePostingDialog,
} from "@/features/applications/application-dialogs/application-dialogs";

// The dialogs that ask before deleting. Server Actions are mocked
// (src/app/applications/__mocks__/actions.ts): the delete actions redirect, so they never return
// unless a story makes them fail.
const FAILED = "Couldn’t reach Bigfoot’s server. Nothing was deleted. Try again.";

const lumen = application("lumen", { company: "Lumen Bio", title: "Engineering Manager, ML Platform" });
const alder = posting("alder", { company: "Alder & Finch", title: "Platform Engineer" });
const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: on(2, 11),
  completed: false,
});

const meta = {
  component: DeleteApplicationDialog,
  args: { app: lumen, open: true, onClose: fn() },
} satisfies Meta<typeof DeleteApplicationDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The open dialog, named by its title. */
const dialog = (name: string) => screen.findByRole("alertdialog", { name });

export const DeleteApplication: Story = {
  play: async () => {
    const open = await dialog("Delete application?");
    await expect(open).toHaveTextContent("Lumen Bio, Engineering Manager, ML Platform will be deleted. This can’t be undone.");
    // The safe choice takes focus.
    await expect(within(open).getByRole("button", { name: "Cancel" })).toHaveFocus();
  },
};

export const DeleteApplicationDeleting: Story = {
  play: async ({ userEvent }) => {
    const open = await dialog("Delete application?");
    await userEvent.click(within(open).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deleteApplicationAction).toHaveBeenCalledWith("lumen"));
    await expect(await within(open).findByRole("button", { name: "Deleting…" })).toBeDisabled();
  },
};

export const DeleteApplicationFailed: Story = {
  beforeEach: () => {
    mocked(deleteApplicationAction).mockResolvedValue({ ok: false, error: FAILED });
  },
  play: async ({ userEvent }) => {
    const open = await dialog("Delete application?");
    await userEvent.click(within(open).getByRole("button", { name: "Delete" }));
    await expect(await within(open).findByRole("alert")).toHaveTextContent(FAILED);
    await expect(open).toBeVisible();
  },
};

export const DeleteApplicationLongText: Story = {
  args: {
    app: {
      ...lumen,
      company: "Northern Lights Software Engineering Co-operative of British Columbia",
      title: "Senior Engineering Manager, Machine Learning Platform and Developer Experience",
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async () => {
    const open = await dialog("Delete application?");
    await expect(open).toHaveTextContent("Northern Lights Software Engineering Co-operative of British Columbia");
    const doc = document.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const DeletePosting: Story = {
  render: () => <DeletePostingDialog posting={alder} open onClose={fn()} />,
  play: async () => {
    const open = await dialog("Delete posting?");
    await expect(open).toHaveTextContent("Alder & Finch, Platform Engineer will be deleted. This can’t be undone.");
  },
};

export const DeletePostingFailed: Story = {
  render: DeletePosting.render,
  beforeEach: () => {
    mocked(deletePostingAction).mockResolvedValue({ ok: false, error: FAILED });
  },
  play: async ({ userEvent }) => {
    const open = await dialog("Delete posting?");
    await userEvent.click(within(open).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deletePostingAction).toHaveBeenCalledWith("alder"));
    await expect(await within(open).findByRole("alert")).toHaveTextContent(FAILED);
  },
};

const deleted = fn(async () => ({ ok: true as const }));
const closed = fn();

export const DeleteInterview: Story = {
  render: () => <DeleteInterviewDialog interview={deepDive} onConfirm={deleted} onClose={fn()} onDeleted={closed} />,
  play: async ({ userEvent }) => {
    const open = await dialog("Delete interview?");
    await expect(open).toHaveTextContent(/^Delete interview\?.*Technical Deep-Dive on .+ will be deleted\. This can’t be undone\./);
    await userEvent.click(within(open).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deleted).toHaveBeenCalledWith(deepDive));
    await waitFor(() => expect(closed).toHaveBeenCalledWith(deepDive));
  },
};

export const DeleteInterviewWithNotes: Story = {
  render: () => (
    <DeleteInterviewDialog
      interview={{ ...deepDive, how_it_went: "Went well.", prep_notes: "Review caching." }}
      onConfirm={deleted}
      onClose={fn()}
      onDeleted={fn()}
    />
  ),
  play: async () => {
    await expect(await dialog("Delete interview?")).toHaveTextContent("will be deleted, with its interview notes and prep notes.");
  },
};

export const DeleteInterviewDateTbd: Story = {
  render: () => <DeleteInterviewDialog interview={{ ...deepDive, at: null }} onConfirm={deleted} onClose={fn()} onDeleted={fn()} />,
  play: async () => {
    await expect(await dialog("Delete interview?")).toHaveTextContent("Technical Deep-Dive will be deleted. This can’t be undone.");
  },
};

const failing = fn(async () => ({ ok: false as const, error: FAILED }));

export const DeleteInterviewFailed: Story = {
  render: () => <DeleteInterviewDialog interview={deepDive} onConfirm={failing} onClose={fn()} onDeleted={closed} />,
  play: async ({ userEvent }) => {
    const open = await dialog("Delete interview?");
    await userEvent.click(within(open).getByRole("button", { name: "Delete" }));
    await expect(await within(open).findByRole("alert")).toHaveTextContent(FAILED);
    await expect(closed).not.toHaveBeenCalled();
  },
};
