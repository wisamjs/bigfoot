import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ApplicationNotFound, PostingNotFound } from "@/features/applications/application-not-found/application-not-found";

// The application not found page's body. Recently viewed reads this browser's storage,
// so each story sets it first.
const KEY = "bigfoot:recent-applications";
const applications = [
  { id: "lumen", company: "Lumen Bio", title: "Engineering Manager, ML Platform" },
  { id: "quillon", company: "Quillon Learning", title: "Senior Engineering Manager" },
];

const meta = {
  component: ApplicationNotFound,
  args: { applications },
  decorators: [(Story) => <main>{Story()}</main>],
} satisfies Meta<typeof ApplicationNotFound>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  beforeEach: () => {
    localStorage.setItem(KEY, JSON.stringify(["gone", "lumen", "quillon"]));
    return () => localStorage.removeItem(KEY);
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Application not found" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/home");
    const links = await canvas.findAllByRole("link", { name: /Lumen Bio|Quillon Learning/ });
    await expect(links.map((link) => link.getAttribute("href"))).toEqual(["/applications/lumen", "/applications/quillon"]);
  },
};

export const NothingViewed: Story = {
  beforeEach: () => localStorage.removeItem(KEY),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  },
};

export const Posting: Story = {
  render: () => <PostingNotFound />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Posting not found" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Back to postings" })).toHaveAttribute("href", "/postings");
    await expect(canvas.queryByRole("heading", { name: "Recently viewed" })).not.toBeInTheDocument();
  },
};
