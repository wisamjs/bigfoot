import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { on } from "@/test/pages";
import { DateTile, DateTileSkeleton, type DateTileTone } from "@/components/shared/date-tile/date-tile";

// An interview's month and day, as the interviews list and the Next interview card show it beside
// the written-out date. Midday local time on the 25th, so the tile reads the 25th in every time
// zone. The tile is aria-hidden, so the play functions find it by its text.
const at = on(7, 12);
const month = "Nov";

/** The tile's props flattened for the controls: a Cancelled tile takes no tone, so `tone` is dropped then. */
type TileArgs = { at: string | null; tone?: DateTileTone; cancelled?: boolean; label?: "month" | "weekday" };

function Tile({ cancelled, tone, ...args }: TileArgs) {
  return cancelled ? <DateTile {...args} cancelled /> : <DateTile {...args} tone={tone} />;
}

const meta = {
  component: Tile,
  args: { at, tone: "outline", cancelled: false },
  argTypes: { tone: { control: "inline-radio", options: ["brand", "outline", "muted", "today"] } },
  // On a card, as in the app: the muted tile is filled with the page's surface colour.
  decorators: [(Story) => <div className="inline-flex rounded-card bg-card p-5">{Story()}</div>],
} satisfies Meta<typeof Tile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Outline: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText(month)).toBeVisible();
    await expect(canvas.getByText("25")).toBeVisible();
  },
};

export const Brand: Story = { args: { tone: "brand" } };

export const Muted: Story = { args: { tone: "muted" } };

export const Today: Story = { args: { tone: "today" } };

export const Tones: Story = {
  render: (args) => (
    <div className="flex gap-3">
      <Tile {...args} tone="brand" />
      <Tile {...args} tone="outline" />
      <Tile {...args} tone="muted" />
      <Tile {...args} tone="today" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("25")).toHaveLength(4);
  },
};

export const Weekday: Story = {
  args: { label: "weekday" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Wed")).toBeVisible();
    await expect(canvas.getByText("25")).toBeVisible();
  },
};

export const Loading: Story = {
  render: () => <DateTileSkeleton />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".skeleton")).toHaveClass("size-14");
  },
};

export const Unscheduled: Story = {
  args: { at: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("TBD")).toBeVisible();
  },
};

export const UnscheduledNext: Story = { args: { at: null, tone: "brand" } };

export const Cancelled: Story = {
  args: { cancelled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(month)).toBeVisible();
    await expect(canvas.getByText("25").parentElement).toHaveClass("border-dashed");
  },
};

export const CancelledWithoutADate: Story = {
  args: { at: null, cancelled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("–")).toBeVisible();
  },
};
