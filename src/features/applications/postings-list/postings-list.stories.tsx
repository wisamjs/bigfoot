import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { posting } from "@/test/applications";
import { MOBILE, NARROW, on } from "@/test/pages";
import { PostingsList } from "@/features/applications/postings-list/postings-list";

// The postings list (BIG-305), the card on the postings page: postings, newest first, each with
// Mark applied. Server Actions are mocked (src/app/applications/__mocks__/actions.ts) and
// succeed unless a story says otherwise.

const postings = [
  posting("alder", {
    company: "Alder & Finch",
    title: "Platform Engineer",
    location: "hybrid",
    office_days: 2,
    posting_url: "https://www.jobs.example.com/alder-finch/platform-engineer",
    created_at: on(-1, 12),
  }),
  posting("kestrel", {
    company: "Kestrel Analytics",
    title: "Senior Frontend Engineer",
    is_sample: true,
    created_at: on(-6, 12),
  }),
];

const meta = {
  title: "Applications/Postings list",
  component: PostingsList,
  args: { postings },
  // It reads the row just saved from the URL.
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/postings" } } },
} satisfies Meta<typeof PostingsList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A row per role with its location, when it was saved, its posting link, and Mark applied. No count. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Postings" });
    await expect(canvas.getByRole("link", { name: /^Open Alder & Finch\b/ })).toHaveAttribute("href", "/postings/alder");
    await expect(canvas.getByText("Platform Engineer · Hybrid - 2x a week")).toBeVisible();
    await expect(card).toHaveTextContent("Saved Nov 17");
    await expect(canvas.getByRole("link", { name: /^jobs\.example\.com/ })).toHaveAttribute("target", "_blank");
    await expect(canvas.getByText("Sample")).toBeVisible();
    await expect(canvas.getAllByRole("button", { name: /^Mark applied/ })).toHaveLength(2);
    await expect(within(card).queryByText("2")).not.toBeInTheDocument();
  },
};

/** Mark applied asks when, today unless changed, then turns the posting into an In progress application. */
export const MarkApplied: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await expect(dialog).toHaveTextContent("Alder & Finch, Platform Engineer, moves to your applications.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await waitFor(() => expect(actions.markAppliedAction).toHaveBeenCalledWith("alder", todayLocal()));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};

/** A failed save says why in the dialog, which stays open. */
export const MarkAppliedFails: Story = {
  beforeEach: () => {
    mocked(actions.markAppliedAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied\b.*Kestrel Analytics/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
  },
};

/** With none: Bigfoot, what the list is for, and Save posting, which opens Add application to save one. */
export const Empty: Story = {
  args: { postings: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Postings you save show up here.")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Save posting" })).toHaveAttribute("href", "/applications/new?save=posting");
  },
};

/** On a phone each row stacks, Mark applied last and full width, with nothing scrolling sideways. Touch screens grow it to 44 px (globals.css). */
async function expectStackedRows(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  const row = canvasElement.querySelector('li[data-posting-id="alder"]')!.getBoundingClientRect();
  const company = canvas.getByRole("link", { name: /^Open Alder & Finch\b/ }).getBoundingClientRect();
  const button = canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }).getBoundingClientRect();
  await expect(button.top).toBeGreaterThan(company.bottom);
  await expect(button.width).toBeGreaterThan(row.width - 1);
}
export const Mobile: Story = { ...MOBILE, play: async ({ canvasElement }) => expectStackedRows(canvasElement) };
export const Narrow: Story = { ...NARROW, play: async ({ canvasElement }) => expectStackedRows(canvasElement) };

/** Just saved from Save posting: `?added=<id>` marks its row. */
export const JustSaved: Story = {
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/postings", query: { added: "kestrel" } } } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('li[data-posting-id="kestrel"]')).toHaveClass("bg-brand-softer");
    await expect(canvasElement.querySelector('li[data-posting-id="alder"]')).not.toHaveClass("bg-brand-softer");
  },
};
