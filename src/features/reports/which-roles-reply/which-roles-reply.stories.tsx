import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { WhichRolesReply } from "@/features/reports/which-roles-reply/which-roles-reply";
import type { RoleGrouping, WhichRolesReply as Roles } from "@/lib/which-roles-reply";

const groupings: RoleGrouping[] = [
  {
    grouping: "source",
    groups: [
      { name: "Referral", heardBack: 6, count: 8 },
      { name: "Cold contact", heardBack: 2, count: 5 },
      { name: "Applied to the posting", heardBack: 12, count: 37 },
    ],
  },
  {
    grouping: "level",
    groups: [
      { name: "Senior", heardBack: 13, count: 25 },
      { name: "No level", heardBack: 3, count: 7 },
      { name: "Staff", heardBack: 4, count: 18 },
    ],
  },
  {
    grouping: "location",
    groups: [
      { name: "Hybrid", heardBack: 8, count: 14 },
      { name: "In-office", heardBack: 3, count: 6 },
      { name: "Remote", heardBack: 6, count: 24 },
    ],
  },
  { grouping: "salary", groups: [{ name: "Not listed", heardBack: 17, count: 50 }] },
  {
    grouping: "board",
    groups: [
      { name: "Greenhouse", heardBack: 9, count: 21 },
      { name: "Other", heardBack: 11, count: 29 },
    ],
  },
];

const roles: Roles = {
  groupings,
  gaps: [
    { grouping: "source", best: groupings[0].groups[0], worst: groupings[0].groups[2] },
    { grouping: "level", best: groupings[1].groups[0], worst: groupings[1].groups[2] },
  ],
};

const meta = {
  component: WhichRolesReply,
  args: { roles, tables: false },
  decorators: [(Story) => <div className="max-w-5xl">{Story()}</div>],
} satisfies Meta<typeof WhichRolesReply>;

export default meta;
type Story = StoryObj<typeof meta>;

const NARROW = { globals: { viewport: { value: "mobile1", isRotated: false } } };

export const Gaps: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Staff roles reply half as often as Senior")).toBeVisible();
    const bars = within(canvas.getByRole("list", { name: "Staff roles reply half as often as Senior" })).getAllByRole("listitem");
    await expect(bars.map((row) => row.textContent)).toEqual(["Senior13 of 25", "Staff4 of 18"]);
    await expect(bars[1].querySelector(".bg-fg-warning")).not.toBeNull();
    const sources = within(canvas.getByRole("list", { name: "Applications to the posting reply half as often as referrals" }));
    await expect(sources.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Referral6 of 8",
      "Applied to the posting12 of 37",
    ]);
    await expect(canvas.queryByRole("list", { name: "Remote roles reply half as often as Hybrid" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("heading", { name: "Job board" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Show all groups" })).toHaveAttribute("aria-expanded", "false");
  },
};

export const AllGroups: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show all groups" }));
    await expect(canvas.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "How you applied",
      "Level in the title",
      "Location",
      "Salary on the posting",
      "Job board",
    ]);
    const levels = within(canvas.getByRole("list", { name: "Level in the title" })).getAllByRole("listitem");
    await expect(levels.map((row) => row.textContent)).toEqual(["Senior13 of 25", "No level3 of 7", "Staff4 of 18"]);
    await expect(canvas.queryByText("No big differences yet.")).not.toBeInTheDocument();
    const fewer = canvas.getByRole("button", { name: "Show only the big differences" });
    await expect(fewer).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(fewer);
    await expect(canvas.getByText("Staff roles reply half as often as Senior")).toBeVisible();
  },
};

export const NoBigDifferences: Story = {
  args: { roles: { groupings: groupings.slice(3), gaps: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No big differences yet.")).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Job board" })).toBeVisible();
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
};

export const NoGroupsYet: Story = {
  args: { roles: { groupings: [], gaps: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No big differences yet.")).toBeVisible();
    await expect(canvas.getByText("Groups show once 5 applications share a source, level, location, salary, or job board.")).toBeVisible();
  },
};

export const Tables: Story = {
  args: { tables: true },
  play: async ({ canvas }) => {
    const level = canvas.getByRole("table", { name: "Staff roles reply half as often as Senior" });
    await expect(within(level).getByRole("row", { name: "Staff 4 of 18" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Show all groups" }));
    await expect(canvas.getAllByRole("table")).toHaveLength(5);
  },
};

export const Narrow: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    // Each sentence above its bars, and Show all groups across the card's width.
    const sentence = canvas.getByText("Staff roles reply half as often as Senior").getBoundingClientRect();
    const bars = canvas.getByRole("list", { name: "Staff roles reply half as often as Senior" }).getBoundingClientRect();
    await expect(bars.top).toBeGreaterThanOrEqual(sentence.bottom);
    const button = canvas.getByRole("button", { name: "Show all groups" }).getBoundingClientRect();
    await expect(button.width).toBeCloseTo(bars.width, 0);
    await expect(button.height).toBeGreaterThanOrEqual(44);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const NarrowAllGroups: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show all groups" }));
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const Dark: Story = { ...Gaps, globals: { theme: "dark" } };
export const NarrowDark: Story = { ...Narrow, globals: { ...NARROW.globals, theme: "dark" } };
