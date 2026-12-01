import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { EmptyState } from "@/components/shared/empty-state/empty-state";
import { CalendarBigfoot, ClipboardBigfoot, MagnifierBigfoot } from "@/components/shared/illustrations/illustrations";
import { Button, Card } from "@/components/ui";

// Bigfoot's one empty state: in a card for an empty list, or a page of its own. Its props
// are a union (level 1 only in the page size), so each story renders it rather than taking args.
const meta = {
  component: EmptyState,
  decorators: [(Story) => <Card edge="brand">{Story()}</Card>],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<Meta>;

const clipboard = <ClipboardBigfoot className="h-auto w-75 max-w-full" />;
const calendar = <CalendarBigfoot className="h-auto w-50 max-w-full" />;
const magnifier = <MagnifierBigfoot className="h-auto w-60 max-w-full" />;

export const CardWithAction: Story = {
  render: () => (
    <EmptyState illustration={clipboard} heading="Your search starts here" level={2} action={<Button>Add your first application</Button>}>
      Add each role as you apply. Bigfoot keeps every application and what’s next for it in one place.
    </EmptyState>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Your search starts here" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Add your first application" })).toBeVisible();
  },
};

export const CardLevel3WithoutAction: Story = {
  render: () => (
    <EmptyState illustration={calendar} heading="All quiet in the woods" level={3}>
      Interviews you add show up here and on the calendar.
    </EmptyState>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 3, name: "All quiet in the woods" })).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const Ruled: Story = {
  render: () => (
    <EmptyState illustration={calendar} heading="All quiet in the woods" level={3} ruled>
      Interviews you add show up here and on the calendar.
    </EmptyState>
  ),
};

export const RuledNarrow: Story = {
  render: () => (
    <EmptyState
      illustration={magnifier}
      heading="No Offer applications right now"
      level={2}
      ruled="narrow"
      action={<Button>Clear filter</Button>}
    >
      Nothing you’re tracking matches this filter. Clear it to see your applications.
    </EmptyState>
  ),
};

export const Page: Story = {
  decorators: [(Story) => <main>{Story()}</main>],
  render: () => (
    <EmptyState
      size="page"
      level={1}
      illustration={magnifier}
      heading="Application not found"
      action={<Button size="lg">Back to Home</Button>}
    >
      It may have been deleted, or the link may be wrong.
    </EmptyState>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Application not found" })).toBeVisible();
  },
};

export const PageLevel2: Story = {
  render: () => (
    <EmptyState size="page" level={2} illustration={magnifier} heading="Nothing to show">
      The page size, one level down.
    </EmptyState>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Nothing to show" })).toBeVisible();
  },
};

export const PageLevel3: Story = {
  render: () => (
    <EmptyState size="page" level={3} illustration={magnifier} heading="Nothing to show">
      The page size, two levels down.
    </EmptyState>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 3, name: "Nothing to show" })).toBeVisible();
  },
};

export const CardOnPhone: Story = { ...CardWithAction, globals: { viewport: { value: "mobile1", isRotated: false } } };
