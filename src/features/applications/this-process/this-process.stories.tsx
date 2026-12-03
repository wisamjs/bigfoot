import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { thisProcess, usualWait } from "@/lib/reports";
import type { Application } from "@/lib/applications";
import { cobalt, DESKTOP, fernway, harbour, marlow, MOBILE, NARROW, processApplications, unscheduledApplications } from "@/test/pages";
import { ThisProcessCard } from "@/features/applications/this-process/this-process";

// An application page's This process card, its figures worked out from every application as the
// route does, at the fixed today in src/test/pages.ts.

/** The card's props for `app`, as the application page works them out. */
function card(app: Application, all = processApplications) {
  return { app, process: thisProcess(all, app)!, usual: usualWait(all) };
}

const meta = {
  component: ThisProcessCard,
  args: card(marlow),
  decorators: [(Story) => <main className="max-w-5xl">{Story()}</main>],
} satisfies Meta<typeof ThisProcessCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const region = (canvas: ReturnType<typeof within>) => within(canvas.getByRole("region", { name: "This process" }));
const timeline = (canvas: ReturnType<typeof within>) =>
  within(region(canvas).getByRole("list", { name: "Timeline" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

export const BothBlocks: Story = {
  ...DESKTOP,
  play: async ({ canvas }) => {
    const card = region(canvas);
    await expect(timeline(canvas)).toEqual([
      "Applied, Oct 19",
      "First reply: 5 days, you usually wait 17",
      "Round 1, Oct 27",
      "Round 1 to 2: 7 days",
      "Round 2, Nov 3",
      "Round 2 to 3: 16 days",
      "Round 3, Nov 19",
    ]);
    await expect(card.getByRole("link", { name: "Compare in reports" })).toHaveAttribute("href", "/reports?tab=progress");
    await expect(card.getByText("20%")).toBeVisible();
    await expect(card.getByText("You get past round 2 4 in 5 times, and 1 in 4 of those end in an Offer.")).toBeVisible();
    await expect(card.getByText("System design")).toBeVisible();
    await expect(card.getByText("1 of 4")).toHaveClass("text-fg-warning");
    await expect(card.getByRole("link", { name: "See your prep notes" })).toHaveAttribute(
      "href",
      "/applications/marlow/interviews/marlow-design",
    );
    // From 1024 px the timeline is drawn: its gaps' days under the bars.
    await expect(card.getAllByText("16 days").filter((days) => days.checkVisibility())).toHaveLength(1);
  },
};

/** On a phone the timeline is a list of rows, and the blocks stack. */
const phone: Story = {
  play: async ({ canvas, canvasElement }) => {
    const card = region(canvas);
    await expect(card.getByText("First reply")).toBeVisible();
    await expect(card.getByText("· you usually wait 17", { exact: false })).toBeVisible();
    await expect(card.getByText("Round 2 → 3")).toBeVisible();
    const [chance, nextUp] = [card.getByText("20%"), card.getByText("1 of 4")].map((el) => el.getBoundingClientRect());
    await expect(nextUp.top).toBeGreaterThan(chance.bottom);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
export const BothBlocksOnAPhone: Story = { ...phone, ...MOBILE };
export const BothBlocksOnA320Phone: Story = { ...phone, ...NARROW };

export const GoneQuiet: Story = {
  args: card(fernway),
  play: async ({ canvas }) => {
    const card = region(canvas);
    await expect(timeline(canvas).slice(-2)).toEqual(["Since round 1: 13 days quiet, usually 5", "Today"]);
    await expect(card.getByText("13 days quiet")).toHaveClass("text-fg-warning");
    await expect(card.queryByText(/^Next up/)).not.toBeInTheDocument();
  },
};

export const GoneQuietOnAPhone: Story = {
  ...GoneQuiet,
  ...MOBILE,
  play: async ({ canvas }) => {
    await expect(region(canvas).getByText("13 days · usually 5")).toBeVisible();
  },
};

export const Done: Story = {
  args: card(cobalt),
  play: async ({ canvas }) => {
    const card = region(canvas);
    await expect(timeline(canvas).slice(-2)).toEqual(["Round 4 to Offer: 5 days", "Offer, Nov 17"]);
    await expect(card.queryByText("Chance of an offer")).not.toBeInTheDocument();
  },
};

export const NextDateTbd: Story = {
  args: card(harbour, unscheduledApplications),
  play: async ({ canvas }) => {
    await expect(timeline(canvas).slice(-2)).toEqual(["Round 2 to 3", "Round 3, Date TBD"]);
  },
};
