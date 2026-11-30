import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { posting } from "@/test/applications";
import { MOBILE, NARROW, on } from "@/test/pages";
import { PostingsCard } from "@/features/applications/postings-card/postings-card";

// The Postings card (BIG-304), above the applications table: postings, newest first, each with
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
  title: "Applications/Postings card",
  component: PostingsCard,
  args: { postings },
  // It reads the row just saved from the URL.
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof PostingsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its heading and count, a row per role with its location, when it was saved, its posting link, and Mark applied. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: /^Postings/ });
    await expect(within(card).getByText("2")).toBeVisible();
    await expect(canvas.getByRole("link", { name: /^Open Alder & Finch\b/ })).toHaveAttribute("href", "/applications/alder");
    await expect(canvas.getByText("Platform Engineer · Hybrid - 2x a week")).toBeVisible();
    await expect(card).toHaveTextContent("Saved Nov 17");
    await expect(canvas.getByRole("link", { name: /^jobs\.example\.com/ })).toHaveAttribute("target", "_blank");
    await expect(canvas.getByText("Sample")).toBeVisible();
    await expect(canvas.getAllByRole("button", { name: /^Mark applied/ })).toHaveLength(2);
  },
};

/** Mark applied turns it into an In progress application, applied today in the viewer's time zone, and says so. */
export const MarkApplied: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }));
    await waitFor(() => expect(actions.markAppliedAction).toHaveBeenCalledWith("alder", todayLocal()));
    // The save status, beside the button: not the row's "Saved Nov 17".
    const row = canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }).parentElement!;
    await expect(await within(row).findByText("Saved")).toBeVisible();
  },
};

/** A failed save says why beside the button, with Retry. */
export const MarkAppliedFails: Story = {
  beforeEach: () => {
    mocked(actions.markAppliedAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied\b.*Kestrel Analytics/ }));
    await expect(await canvas.findByText("Couldn’t reach Bigfoot’s server. Try again.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: /Retry/ })).toBeVisible();
  },
};

/** Nothing at all while there are none. */
export const Empty: Story = {
  args: { postings: [] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("section")).toBeNull();
  },
};

/** On a phone each row stacks, Mark applied last, with nothing scrolling sideways. Touch screens grow it to 44 px (globals.css). */
async function expectStackedRows(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  const company = canvas.getByRole("link", { name: /^Open Alder & Finch\b/ }).getBoundingClientRect();
  const button = canvas.getByRole("button", { name: /^Mark applied\b.*Alder & Finch/ }).getBoundingClientRect();
  await expect(button.top).toBeGreaterThan(company.bottom);
}
export const Mobile: Story = { ...MOBILE, play: async ({ canvasElement }) => expectStackedRows(canvasElement) };
export const Narrow: Story = { ...NARROW, play: async ({ canvasElement }) => expectStackedRows(canvasElement) };

/** Just saved from Save posting: `?added=<id>` marks its row. */
export const JustSaved: Story = {
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications", query: { added: "kestrel" } } } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('li[data-posting-id="kestrel"]')).toHaveClass("bg-brand-softer");
    await expect(canvasElement.querySelector('li[data-posting-id="alder"]')).not.toHaveClass("bg-brand-softer");
  },
};
