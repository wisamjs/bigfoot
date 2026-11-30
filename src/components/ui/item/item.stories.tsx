import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChevronRight } from "lucide-react";
import { expect } from "storybook/test";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemLink, ItemMedia, ItemTitle } from "@/components/ui/item/item";

// One row of a list, on a card as in the app. A row with an ItemLink opens from anywhere on it.

const meta = {
  component: Item,
  decorators: [(Story) => <div className="max-w-md rounded-card bg-card p-3">{Story()}</div>],
} satisfies Meta<typeof Item>;

export default meta;
type Story = StoryObj<typeof meta>;

function Row({
  variant,
  linked = true,
  title = "Technical screen",
}: {
  variant?: "default" | "divided" | "compact";
  linked?: boolean;
  title?: string;
}) {
  return (
    <Item variant={variant} asChild>
      <li>
        <ItemMedia>
          <span aria-hidden className="size-12 rounded-control bg-surface" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{linked ? <ItemLink href="#row">{title}</ItemLink> : title}</ItemTitle>
          <ItemDescription>Birch Labs · Frontend Engineer</ItemDescription>
        </ItemContent>
        <ItemActions>
          2:00 PM
          {linked && <ChevronRight aria-hidden className="size-4" />}
        </ItemActions>
      </li>
    </Item>
  );
}

/** A linked row: filled card-strong on hover, a ring round the row on focus. */
export const Default: Story = {
  render: () => (
    <ItemGroup>
      <Row />
      <Row title="Hiring manager" />
    </ItemGroup>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
    await expect(canvas.getByRole("link", { name: "Technical screen" })).toHaveAttribute("data-slot", "item-link");
  },
};

/** Keyboard focus on the link rings the whole row. */
export const Focused: Story = {
  render: () => (
    <ItemGroup>
      <Row />
    </ItemGroup>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Technical screen" })).toHaveFocus();
  },
};

/** A row with no link: no hover, nothing to open. */
export const ReadOnly: Story = {
  render: () => (
    <ItemGroup>
      <Row linked={false} />
    </ItemGroup>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

/** Rows ruled apart, as a card's list of interviews. */
export const Divided: Story = {
  render: () => (
    <ItemGroup>
      <Row variant="divided" />
      <Row variant="divided" title="Hiring manager" />
    </ItemGroup>
  ),
};

/** One short line, as a picked day's interviews. */
export const Compact: Story = {
  render: () => (
    <ItemGroup className="text-sm">
      <Item variant="compact" asChild>
        <li>
          <ItemContent>
            <ItemTitle className="font-normal">
              <ItemLink href="#row">2:00 PM · Technical screen · Birch Labs</ItemLink>
            </ItemTitle>
          </ItemContent>
          <ChevronRight aria-hidden className="size-4" />
        </li>
      </Item>
    </ItemGroup>
  ),
};

/** A long title wraps rather than pushing the row wider. */
export const LongText: Story = {
  render: () => (
    <ItemGroup>
      <Row title="Final round with the VP of Engineering and two senior staff engineers from the platform team" />
    </ItemGroup>
  ),
};
