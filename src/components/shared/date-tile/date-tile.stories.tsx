import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { on } from "@/test/pages";
import { DateTile, DateTileSkeleton } from "@/components/shared/date-tile/date-tile";

// An interview's month and day, as the interviews list and the Next interview card show it beside
// the written-out date. Midday local time on the 25th, so the tile reads the 25th in every time
// zone. The tile is aria-hidden, so the play functions find it by its text.
const at = on(7, 12);
const month = "Nov";

const meta = {
  component: DateTile,
  args: { at, tone: "outline" },
  argTypes: { tone: { control: "inline-radio", options: ["brand", "outline", "muted", "today"] } },
  // On a card, as in the app: the muted tile is filled with the page's surface colour.
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof DateTile>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An interview still ahead: outlined. */
export const Outline: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText(month)).toBeVisible();
    await expect(canvas.getByText("25")).toBeVisible();
  },
};

/** The next interview, filled with the brand colour (the Next interview card). */
export const Brand: Story = { args: { tone: "brand" } };

/** A completed interview: filled with the surface colour, no outline. */
export const Muted: Story = { args: { tone: "muted" } };

/** Today's interview in Home's agenda: blue, as the calendar's dots for the days ahead. */
export const Today: Story = { args: { tone: "today" } };

/** The tones side by side, as a list of interviews mixes them. */
export const Tones: Story = {
  render: (args) => (
    <div className="flex gap-3">
      <DateTile {...args} tone="brand" />
      <DateTile {...args} tone="outline" />
      <DateTile {...args} tone="muted" />
      <DateTile {...args} tone="today" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("25")).toHaveLength(4);
  },
};

/** The weekday in place of the month, as Home's agenda shows it under a heading that names the month. */
export const Weekday: Story = {
  args: { label: "weekday" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Wed")).toBeVisible();
    await expect(canvas.getByText("25")).toBeVisible();
  },
};

/** While a list loads: the tile's shape in skeleton. */
export const Loading: Story = {
  render: () => <DateTileSkeleton />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".skeleton")).toHaveClass("size-14");
  },
};

/** An Unscheduled interview in a list (BIG-221): "TBD" in a dashed brand outline. */
export const Unscheduled: Story = {
  args: { at: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("TBD")).toBeVisible();
  },
};

/** An Unscheduled interview as the next one (the next up card): brand-soft inside the dashed outline. */
export const UnscheduledNext: Story = { args: { at: null, tone: "brand" } };

/** An Abandoned interview in a list (BIG-222): a dash in a dashed grey outline, as it never took place. */
export const Abandoned: Story = {
  args: { at: null, abandoned: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("–")).toBeVisible();
  },
};
