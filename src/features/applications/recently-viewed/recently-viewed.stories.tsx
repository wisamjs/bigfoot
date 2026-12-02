import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";
import { RecentlyViewed, RememberViewed } from "@/features/applications/recently-viewed/recently-viewed";

// The list reads this browser's storage, so each story sets it first and clears it after.
const KEY = "bigfoot:recent-applications";
const applications = [
  { id: "lumen", company: "Lumen Bio", title: "Engineering Manager, ML Platform" },
  { id: "quillon", company: "Quillon Learning", title: "Senior Engineering Manager" },
  { id: "tilth", company: "Tilth", title: "Staff Engineer" },
];

/** Stores `ids` as the recently viewed before the story renders, and clears them after. */
const viewed = (ids: unknown) => () => {
  localStorage.setItem(KEY, JSON.stringify(ids));
  return () => localStorage.removeItem(KEY);
};

const meta = {
  component: RecentlyViewed,
  args: { applications },
  decorators: [(Story) => <main className="flex flex-col items-center">{Story()}</main>],
} satisfies Meta<typeof RecentlyViewed>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  beforeEach: viewed(["quillon", "lumen"]),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 2, name: "Recently viewed" })).toBeVisible();
    const links = canvas.getAllByRole("link");
    await expect(links.map((link) => link.textContent)).toEqual([
      "Quillon Learning · Senior Engineering Manager",
      "Lumen Bio · Engineering Manager, ML Platform",
    ]);
    await expect(links[0]).toHaveAttribute("href", "/applications/quillon");
  },
};

export const SkipsDeleted: Story = {
  beforeEach: viewed(["gone", "tilth"]),
  play: async ({ canvas }) => {
    const links = await canvas.findAllByRole("link");
    await expect(links.map((link) => link.getAttribute("href"))).toEqual(["/applications/tilth"]);
  },
};

export const NothingViewed: Story = {
  beforeEach: () => localStorage.removeItem(KEY),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  },
};

export const StorageUnreadable: Story = {
  beforeEach: () => {
    localStorage.setItem(KEY, "not json");
    return () => localStorage.removeItem(KEY);
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  },
};

export const LongText: Story = {
  args: {
    applications: [
      {
        id: "northern",
        company: "Northern Lights Software Engineering Co-operative of British Columbia",
        title: "Senior Staff Software Engineer, Developer Experience and Internal Platform Tooling",
      },
    ],
  },
  beforeEach: viewed(["northern"]),
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("link", { name: /^Northern Lights/ })).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const RememberAnApplication: Story = {
  beforeEach: viewed(["lumen", "tilth"]),
  render: () => <RememberViewed id="tilth" />,
  play: async () => {
    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY) ?? "[]")).toEqual(["tilth", "lumen"]));
  },
};
