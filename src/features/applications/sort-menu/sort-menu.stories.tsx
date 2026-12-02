import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { SortMenu } from "@/features/applications/sort-menu/sort-menu";

// The applications page's sort on a phone, where the table's column headers are hidden. It is
// hidden from `sm` up, so every story is at a phone's width.

const meta = {
  component: SortMenu,
  args: { sort: "progress", onSort: fn() },
  globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof SortMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ByProgress: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Progress" })).toBeVisible();
  },
};

export const ByApplication: Story = {
  args: { sort: "application" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Application" })).toBeVisible();
  },
};

export const ByNext: Story = {
  args: { sort: "next" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Next" })).toBeVisible();
  },
};

export const ByLocation: Story = {
  args: { sort: "location" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort: Location" })).toBeVisible();
  },
};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort: Progress" }));
    const options = await screen.findAllByRole("menuitemradio");
    await expect(options.map((option) => option.textContent)).toEqual(["Progress", "Application", "Next", "Location"]);
    await expect(screen.getByRole("menuitemradio", { name: "Progress" })).toBeChecked();
    await expect(screen.getByText("Sort by")).toBeVisible();
  },
};

export const PickASort: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort: Progress" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Location" }));
    await expect(args.onSort).toHaveBeenCalledWith("location");
  },
};

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Sort: Progress" })).toHaveFocus();
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Sort: Progress" }).getBoundingClientRect();
    await expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
  },
};
