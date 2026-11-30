import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect } from "storybook/test";
import { ItemGroup } from "@/components/ui";
import { InterviewItem } from "@/components/shared/interview-item/interview-item";
import { on } from "@/test/pages";

// One interview in a list, as Home's agenda, the application page's interviews card, and the
// journey draw it. Midday on the 25th, so the tile reads the 25th in every time zone. Its props are
// a union (linked or read-only), so each story renders its own row rather than taking args.

const at = on(7, 12);
const href = "/applications/birch/interviews/technical";

type Props = ComponentProps<typeof InterviewItem>;

/** The story's row: its own props over the title the stories share. */
function row(props: Omit<Props, "title"> & { title?: string }) {
  return function Row() {
    return <InterviewItem {...({ title: "Technical screen", ...props } as Props)} />;
  };
}

const agenda = {
  href,
  name: "Birch Labs, Technical screen, Wednesday, November 25 at 12:00 PM",
  tile: { at, label: "weekday" },
  subtitle: "Birch Labs · Frontend Engineer",
  end: "12:00 PM",
} satisfies Omit<Props, "title">;

const meta = {
  component: InterviewItem,
  decorators: [
    (Story) => (
      <div className="max-w-lg rounded-card bg-card p-3">
        <ItemGroup>{Story()}</ItemGroup>
      </div>
    ),
  ],
} satisfies Meta<typeof InterviewItem>;

export default meta;
type Story = StoryObj<Meta>;

/** Home's agenda on a wide screen: the weekday tile, the company and role, the time, and a chevron. */
export const Agenda: Story = {
  render: row(agenda),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: `Open interview: ${agenda.name}` })).toHaveAttribute("href", href);
  },
};

/** Today's interview: the blue tile. */
export const Today: Story = { render: row({ ...agenda, tile: { at, label: "weekday", tone: "today" } }) };

/** Past: the muted tile, and the title steps down to body text. */
export const Past: Story = { render: row({ ...agenda, tile: { at, label: "weekday", tone: "muted" }, past: true }) };

/** A phone's agenda: the month tile with the time under it, the company alone, no chevron. */
export const Phone: Story = {
  render: row({
    href,
    name: agenda.name,
    tile: { at, under: <span className="text-xs font-medium text-body">12:00 PM</span> },
    subtitle: "Birch Labs",
    mark: null,
  }),
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** An Unscheduled interview: the TBD tile. */
export const Unscheduled: Story = {
  render: row({ href, name: "Birch Labs, Round 3 · Technical screen, Date TBD", tile: { at: null }, subtitle: "Birch Labs · Round 3" }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("TBD")).toBeVisible();
  },
};

/** The application page's card: rows ruled apart, the category beside the title, the notes below, selectable. */
export const Divided: Story = {
  render: row({
    variant: "divided",
    href,
    tile: { at, tone: "muted" },
    titleAside: <span className="text-sm text-body">Technical</span>,
    subtitle: "Wed, Nov 25 · 12:00 PM",
    children: <p className="m-0 type-body text-heading">It went well: we talked through the design of the booking flow.</p>,
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open interview: Technical screen" })).toBeVisible();
    await expect(canvas.getByText(/It went well/)).toBeVisible();
  },
};

/** A picked day's one line: no tile. */
export const Compact: Story = {
  render: row({ variant: "compact", href, title: "12:00 PM · Technical screen · Birch Labs" }),
};

/** The journey's read-only row: no link, no chevron. */
export const ReadOnly: Story = {
  render: row({
    tile: { at },
    subtitle: "Birch Labs",
    end: (
      <span className="flex flex-col items-end">
        <span className="text-heading">In 7 days</span>
        12:00 PM
      </span>
    ),
  }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

/** A long title and company wrap rather than pushing the row wider. */
export const LongText: Story = {
  render: row({
    ...agenda,
    title: "Final round with the VP of Engineering and two senior staff engineers from the platform team",
    subtitle: "Birch Labs International Holdings · Senior Frontend Engineer, Design Systems",
  }),
};
