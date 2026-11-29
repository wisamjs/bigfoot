import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { on } from "@/test/pages";
import { DateTile } from "@/features/applications/date-tile/date-tile";

// An interview's month and day, as the interviews list and the Next interview card show it beside
// the written-out date. Midday local time on the 25th, so the tile reads the 25th in every time
// zone. The tile is aria-hidden, so the play functions find it by its text.
const at = on(7, 12);
const month = "Nov";

const meta = {
  component: DateTile,
  args: { at, tone: "outline" },
  argTypes: { tone: { control: "inline-radio", options: ["brand", "outline", "muted"] } },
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

/** The three tones side by side, as a list of interviews mixes them. */
export const Tones: Story = {
  render: (args) => (
    <div className="flex gap-3">
      <DateTile {...args} tone="brand" />
      <DateTile {...args} tone="outline" />
      <DateTile {...args} tone="muted" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("25")).toHaveLength(3);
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
