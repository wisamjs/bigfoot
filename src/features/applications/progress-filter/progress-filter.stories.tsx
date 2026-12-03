import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, screen, within } from "storybook/test";
import type { ProgressFilter } from "@/lib/applications";
import { FilterStatus, ProgressMenu, ProgressToggleGroup } from "@/features/applications/progress-filter/progress-filter";

// The applications page's progress filter: the toggle group and its status as wide screens show
// them, and the menu button the card's toolbar holds below `lg`. Picking a value here only changes
// the story's state; the page keeps it in the URL.

/** A search with every progress value: All counts the Active applications and Offers. */
const COUNTS: Record<ProgressFilter, number> = {
  all: 10,
  scheduled: 2,
  unscheduled: 1,
  waiting: 2,
  applied: 2,
  ghosted: 2,
  offer: 1,
  closed: 3,
};

function Filter({ progress: initial, counts }: { progress: ProgressFilter; counts: Record<ProgressFilter, number> }) {
  const [progress, setProgress] = useState(initial);
  const filter = { progress, counts, onProgress: setProgress };
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ProgressToggleGroup {...filter} />
        <FilterStatus {...filter} shown={counts[progress]} />
      </div>
      <ProgressMenu {...filter} />
    </div>
  );
}

const meta = {
  component: Filter,
  args: { progress: "all", counts: COUNTS },
} satisfies Meta<typeof Filter>;

export default meta;
type Story = StoryObj<typeof meta>;

const toggles = (canvasElement: HTMLElement) => within(within(canvasElement).getByRole("radiogroup", { name: "Progress" }));

export const All: Story = {
  play: async ({ canvas, canvasElement }) => {
    const items = toggles(canvasElement).getAllByRole("radio");
    await expect(items.map((item) => item.textContent)).toEqual([
      "All 10",
      "Interview scheduled 2",
      "Next round · date TBD 1",
      "Waiting 2",
      "Applied 2",
      "Ghosted 2",
      "Offer 1",
      "Closed 3",
    ]);
    await expect(toggles(canvasElement).getByRole("radio", { name: "All 10" })).toBeChecked();
    await expect(canvas.getByRole("button", { name: "Filter: All" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Clear filter" })).not.toBeInTheDocument();
  },
};

export const InterviewScheduled: Story = {
  args: { progress: "scheduled" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Interview scheduled 2" })).toBeChecked();
    await expect(canvas.getByText("Showing 2 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Interview scheduled" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Clear filter" })).toBeVisible();
  },
};

export const Unscheduled: Story = {
  args: { progress: "unscheduled" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Next round · date TBD 1" })).toBeChecked();
    await expect(canvas.getByText("Showing 1 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Next round · date TBD" })).toBeVisible();
  },
};

export const Waiting: Story = {
  args: { progress: "waiting" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Waiting 2" })).toBeChecked();
    await expect(canvas.getByText("Showing 2 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Waiting" })).toBeVisible();
  },
};

export const Applied: Story = {
  args: { progress: "applied" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Applied 2" })).toBeChecked();
    await expect(canvas.getByText("Showing 2 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Applied" })).toBeVisible();
  },
};

export const Ghosted: Story = {
  args: { progress: "ghosted" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Ghosted 2" })).toBeChecked();
    await expect(canvas.getByText("Showing 2 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Ghosted" })).toBeVisible();
  },
};

export const Offer: Story = {
  args: { progress: "offer" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Offer 1" })).toBeChecked();
    await expect(canvas.getByText("Showing 1 of 10")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Offer" })).toBeVisible();
  },
};

export const Closed: Story = {
  args: { progress: "closed" },
  play: async ({ canvas, canvasElement }) => {
    await expect(toggles(canvasElement).getByRole("radio", { name: "Closed 3" })).toBeChecked();
    // All doesn't count Closed, so it is counted on its own.
    await expect(canvas.getByText("Showing 3 Closed")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Filter: Closed" })).toBeVisible();
  },
};

export const GroupWithNoApplications: Story = {
  args: { counts: { ...COUNTS, all: 5, unscheduled: 0, applied: 0, ghosted: 0, closed: 0 } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const items = toggles(canvasElement).getAllByRole("radio");
    await expect(items.map((item) => item.textContent)).toEqual(["All 5", "Interview scheduled 2", "Waiting 2", "Offer 1"]);
    await userEvent.click(canvas.getByRole("button", { name: "Filter: All" }));
    const options = await screen.findAllByRole("menuitemradio");
    await expect(options.map((option) => option.textContent)).toEqual(["All5", "Interview scheduled2", "Waiting2", "Offer1"]);
  },
};

export const PickAndClear: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(toggles(canvasElement).getByRole("radio", { name: "Waiting 2" }));
    const status = canvas.getByText("Showing 2 of 10");
    await expect(status).toHaveAttribute("aria-live", "polite");
    await userEvent.click(canvas.getByRole("button", { name: "Clear filter" }));
    await expect(toggles(canvasElement).getByRole("radio", { name: "All 10" })).toBeChecked();
    await expect(canvas.queryByText(/^Showing/)).not.toBeInTheDocument();
  },
};

export const MenuOpen: Story = {
  args: { progress: "waiting" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter: Waiting" }));
    const menu = await screen.findByRole("menu", { name: "Filter by progress" });
    await expect(within(menu).getByRole("menuitemradio", { name: /^Waiting/ })).toBeChecked();
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: /^Offer/ }));
    await expect(canvas.getByRole("button", { name: "Filter: Offer" })).toBeVisible();
  },
};

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.tab();
    await expect(toggles(canvasElement).getByRole("radio", { name: "All 10" })).toHaveFocus();
  },
};

export const Phone: Story = {
  args: { progress: "unscheduled" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter: Next round · date TBD" }));
    const menu = await screen.findByRole("menu", { name: "Filter by progress" });
    // The menu stays inside a 320 px screen.
    await expect(menu.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
  },
};
