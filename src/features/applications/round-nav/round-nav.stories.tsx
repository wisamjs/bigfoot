import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { application, interview } from "@/test/applications";
import { on } from "@/test/pages";
import { RoundNav } from "@/features/applications/round-nav/round-nav";

const screen = interview("screen", { application_id: "lumen", category: "recruiter", title: "Recruiter Screen", at: on(-17, 10) });
const manager = interview("manager", { application_id: "lumen", category: "hiring_manager", title: "Hiring Manager", at: on(-10, 11) });
const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: on(2, 11),
  completed: false,
});

const lumen = application("lumen", { company: "Lumen Bio", interviews: [screen, manager, deepDive] });

const meta = {
  component: RoundNav,
  args: { app: lumen, interview: manager },
  decorators: [(Story) => <div className="max-w-4xl">{Story()}</div>],
} satisfies Meta<typeof RoundNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MiddleRound: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Previous: Round 1 · Recruiter Screen" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/screen",
    );
    await expect(canvas.getByRole("link", { name: "Next: Round 3 · Technical Deep-Dive" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/deep-dive",
    );
  },
};

export const MiddleRoundOnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Previous: R1 · Recruiter Screen" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Next: R3 · Technical Deep-Dive" })).toBeVisible();
  },
};

export const FirstRound: Story = {
  args: { interview: screen },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link", { name: /^Previous:/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Next: Round 2 · Hiring Manager" })).toBeVisible();
  },
};

export const LastRound: Story = {
  args: { interview: deepDive },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Previous: Round 2 · Hiring Manager" })).toBeVisible();
    await expect(canvas.queryByRole("link", { name: /^Next:/ })).not.toBeInTheDocument();
  },
};

export const OnlyRound: Story = {
  args: { app: { ...lumen, interviews: [screen] }, interview: screen },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("navigation", { name: "Other rounds" })).not.toBeInTheDocument();
  },
};

export const LongTitles: Story = {
  args: {
    app: {
      ...lumen,
      interviews: [{ ...screen, title: "Strategic Alignment with the Senior Director of Platform Engineering" }, manager, deepDive],
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("link", { name: /^Previous: R1 · Strategic Alignment/ })).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
