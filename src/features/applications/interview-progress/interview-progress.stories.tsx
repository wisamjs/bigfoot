import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor, within } from "storybook/test";
import { application, interview } from "@/test/applications";
import { dayOf, on } from "@/test/pages";
import { InterviewProgress } from "@/features/applications/interview-progress/interview-progress";

const screen = interview("screen", { application_id: "lumen", category: "recruiter", title: "Recruiter Screen", at: on(-17, 10) });
const manager = interview("manager", { application_id: "lumen", category: "hiring_manager", title: "Hiring Manager", at: on(-10, 11) });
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
  at: null,
  completed: false,
});

const lumen = application("lumen", {
  company: "Lumen Bio",
  applied_on: dayOf(-26),
  is_waiting: false,
  waiting_since: null,
  interviews: [screen, manager, deepDive, leadership],
});

const meta = {
  component: InterviewProgress,
  args: { app: lumen },
  decorators: [(Story) => <div className="max-w-4xl">{Story()}</div>],
} satisfies Meta<typeof InterviewProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The segments' links, in order. */
const segments = (canvas: ReturnType<typeof within>) =>
  within(canvas.getByRole("list", { name: "Interviews by date" })).getAllByRole("link");

export const ApplicationPage: Story = {
  play: async ({ canvas }) => {
    const links = segments(canvas);
    await expect(links).toHaveLength(4);
    await waitFor(() => expect(links[0]).toHaveAccessibleName(/^Round 1 · Nov 1 · Completed.*Recruiter Screen$/));
    await expect(links[2]).toHaveAccessibleName(/^Round 3 · Nov 20 · In 2 days.*Technical Deep-Dive$/);
    await expect(links[2].querySelector("[aria-hidden].h-1\\.5")).toHaveClass("bg-brand");
    await expect(links[3]).toHaveAccessibleName(/^Round 4 · Date TBD.*Leadership$/);
    await expect(canvas.getByText("2 of 4 interviews completed")).not.toBeVisible();
  },
};

export const FirstRound: Story = {
  args: { current: "screen" },
  play: async ({ canvas }) => {
    const links = segments(canvas);
    await expect(links[0]).toHaveAttribute("aria-current", "page");
    await expect(links[0]).toHaveAccessibleName(/^Round 1 · This interview · Nov 1.*Recruiter Screen$/);
  },
};

export const FirstRoundOnAPhone: Story = {
  ...FirstRound,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 1 of 4")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Next: R2 · Hiring Manager →" })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/manager",
    );
  },
};

export const MiddleRound: Story = {
  args: { current: "deep-dive" },
  play: async ({ canvas }) => {
    await expect(segments(canvas)[2]).toHaveAttribute("aria-current", "page");
    await expect(segments(canvas)[2]).toHaveAccessibleName(/^Round 3 · This interview · Nov 20/);
  },
};

export const MiddleRoundOnAPhone: Story = {
  args: { current: "deep-dive" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 3 of 4")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Next: R4 · Leadership →" })).toBeVisible();
  },
};

export const LastRound: Story = {
  args: { app: { ...lumen, interviews: [screen, manager, deepDive] }, current: "deep-dive" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 3 of 3")).toBeVisible();
    await expect(canvas.queryByRole("link", { name: /^Next:/ })).not.toBeInTheDocument();
  },
};

export const Unscheduled: Story = {
  args: { current: "leadership" },
  play: async ({ canvas }) => {
    await expect(segments(canvas)[3]).toHaveAccessibleName(/^Round 4 · This interview · Date TBD.*Leadership$/);
  },
};

export const UnscheduledOnAPhone: Story = {
  args: { current: "leadership" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 4 of 4 · Date TBD")).toBeVisible();
  },
};

const withdrawn = {
  ...lumen,
  status: "closed" as const,
  outcome: "no_offer" as const,
  cause: "withdrawn" as const,
  interviews: [screen, manager, { ...deepDive, cancelled: true }, { ...leadership, cancelled: true }],
};

export const Cancelled: Story = {
  args: { app: withdrawn },
  play: async ({ canvas }) => {
    await expect(segments(canvas)[2]).toHaveAccessibleName(/^Round 3 · .+ · Cancelled.*Technical Deep-Dive$/);
    await expect(segments(canvas)[3]).toHaveAccessibleName(/^Round 4 · Cancelled.*Leadership$/);
  },
};

export const CancelledOnAPhone: Story = {
  args: { app: withdrawn, current: "deep-dive" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Round 3 of 4 · Cancelled")).toBeVisible();
  },
};

export const CancelledWhileActive: Story = {
  args: { app: { ...lumen, interviews: [screen, manager, { ...deepDive, cancelled: true }, leadership] } },
  play: async ({ canvas }) => {
    await expect(segments(canvas)[2]).toHaveAccessibleName(/^Round 3 · .+ · Cancelled.*Technical Deep-Dive$/);
    await expect(segments(canvas)[3]).toHaveAccessibleName(/^Round 4 · Date TBD.*Leadership$/);
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2 of 4 interviews completed")).toBeVisible();
  },
};

export const NoInterviews: Story = {
  args: { app: { ...lumen, interviews: [] } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("ol")).toBeNull();
  },
};

export const LongTitles: Story = {
  args: {
    app: {
      ...lumen,
      interviews: [
        { ...screen, title: "Strategic Alignment with the Senior Director of Platform Engineering" },
        manager,
        deepDive,
        leadership,
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Strategic Alignment with the Senior Director of Platform Engineering")).toHaveClass("sm:truncate");
  },
};
