import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { application, interview } from "@/test/applications";
import { dayOf, on } from "@/test/pages";
import { InterviewList } from "@/features/applications/interview-list/interview-list";

const screen = interview("screen", {
  application_id: "lumen",
  category: "recruiter",
  title: "Recruiter Screen",
  at: on(-17, 10),
  how_it_went: "Quick walkthrough of my last team. Band lines up with what I asked for.",
});
const manager = interview("manager", {
  application_id: "lumen",
  category: "hiring_manager",
  title: "Hiring Manager",
  at: on(-10, 11),
});
const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: on(2, 11),
  completed: false,
});
const leadership = interview("leadership", {
  application_id: "lumen",
  category: "people_management",
  title: "Leadership",
  at: on(9, 13),
  completed: false,
});
const panel = interview("panel", {
  application_id: "lumen",
  category: "culture",
  title: "Panel",
  at: null,
  completed: false,
});

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  applied_on: dayOf(-26),
  is_waiting: false,
  waiting_since: null,
  interviews: [screen, manager, deepDive, leadership, panel],
});

const meta = {
  component: InterviewList,
  // The next interview (the Technical Deep-Dive) has its own card, so it isn't listed.
  args: { app: lumen, later: [leadership, panel], completed: [manager, screen], cancelled: [] },
  decorators: [(Story) => <main className="max-w-4xl">{Story()}</main>],
} satisfies Meta<typeof InterviewList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LaterAndCompleted: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Interviews" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add interview" })).toHaveAttribute("href", "/interviews/new?application=lumen");
    const later = canvas.getByRole("list", { name: "Later" });
    await expect(later).toHaveTextContent("Leadership");
    await expect(later).toHaveTextContent("Panel");
    const completed = canvas.getByRole("list", { name: "Completed" });
    await expect(completed).toHaveTextContent(/Hiring Manager.*Recruiter Screen/);
    await expect(canvas.queryByRole("list", { name: "Cancelled" })).not.toBeInTheDocument();
  },
};

export const Later: Story = {
  args: { completed: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Later" })).toBeVisible();
    await expect(canvas.queryByRole("list", { name: "Completed" })).not.toBeInTheDocument();
  },
};

export const Completed: Story = {
  args: { later: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list", { name: "Later" })).not.toBeInTheDocument();
    await expect(within(canvas.getByRole("list", { name: "Completed" })).getByText("Band lines up", { exact: false })).toBeVisible();
  },
};

const rejected = {
  ...lumen,
  status: "closed" as const,
  outcome: "no_offer" as const,
  cause: "rejected" as const,
  interviews: [screen, manager, panel],
};

/** Withdrawn with the Leadership round booked and the Panel still Date TBD: both Cancelled, the dated one on its day. */
const cancelledLeadership = { ...leadership, cancelled: true };
const cancelledPanel = { ...panel, cancelled: true };

export const Cancelled: Story = {
  args: {
    app: { ...rejected, cause: "withdrawn" as const, interviews: [screen, manager, cancelledLeadership, cancelledPanel] },
    later: [],
    completed: [manager, screen],
    cancelled: [cancelledLeadership, cancelledPanel],
  },
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "Cancelled" });
    await expect(list).toHaveTextContent("Leadership");
    await expect(list).toHaveTextContent("Panel");
    await expect(within(list).getByText("–")).toBeInTheDocument();
    await expect(within(list).getByText("Cancelled, Date TBD")).toHaveClass("sr-only");
  },
};

export const CancelledWhileActive: Story = {
  args: { app: { ...lumen, interviews: [screen, manager, deepDive, cancelledLeadership] }, later: [], cancelled: [cancelledLeadership] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Cancelled" })).toHaveTextContent("Leadership");
    await expect(canvas.queryByText("–")).not.toBeInTheDocument();
  },
};

export const CancelledOnAPhone: Story = {
  ...Cancelled,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const OnlyTheNextOne: Story = {
  args: { app: { ...lumen, interviews: [deepDive] }, later: [], completed: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing else booked yet.")).toBeVisible();
  },
};

export const NoInterviews: Story = {
  args: { app: { ...lumen, interviews: [], is_waiting: true, waiting_since: dayOf(-26) }, later: [], completed: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 3, name: "No interviews yet" })).toBeVisible();
    await expect(await canvas.findByText(/You applied 26 days ago\./)).toBeVisible();
    await expect(canvas.getByText(/this moves to Interview scheduled/)).toBeVisible();
    // One Add interview, the empty state's, not the card's too.
    await expect(canvas.getAllByRole("link", { name: "Add interview" })).toHaveLength(1);
  },
};

export const NoInterviewsWhenDone: Story = {
  args: { app: { ...rejected, interviews: [] }, later: [], completed: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/You can still add one to keep a record of how it went\./)).toBeVisible();
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
