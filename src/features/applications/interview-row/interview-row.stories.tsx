import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ItemGroup } from "@/components/ui";
import { interview } from "@/test/applications";
import { on } from "@/test/pages";
import { InterviewRow } from "@/features/applications/interview-row/interview-row";

const ahead = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: on(2, 11),
  completed: false,
});

const completed = interview("manager", {
  application_id: "lumen",
  category: "hiring_manager",
  title: "Hiring Manager",
  at: on(-10, 11),
  what_they_asked: "Tell me about a time you had to let someone go.\nHow do you decide what your team does not build?",
  how_it_went:
    "Dug into how I handle underperformance and how I split time between hands-on work and people work. The incident story landed well.\n\nRambled on the roadmap question.",
  takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
});

const meta = {
  component: InterviewRow,
  args: { applicationId: "lumen", interview: ahead },
  decorators: [
    (Story) => (
      <div className="max-w-2xl rounded-card bg-card p-3">
        <ItemGroup>{Story()}</ItemGroup>
      </div>
    ),
  ],
} satisfies Meta<typeof InterviewRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ahead: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /Technical Deep-Dive/ })).toHaveAttribute(
      "href",
      "/applications/lumen/interviews/deep-dive",
    );
    await expect(await canvas.findByText("11:00 AM")).toBeVisible();
    await expect(canvas.getByText("Project deep-dive")).toBeVisible();
    await expect(canvas.queryByText("Completed")).not.toBeInTheDocument();
  },
};

export const Today: Story = {
  args: { interview: { ...ahead, at: on(0, 15) }, today: true },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("3:00 PM")).toHaveClass("text-tone-blue-fg");
  },
};

export const CompletedWithNoNotes: Story = {
  args: { interview: { ...completed, what_they_asked: null, how_it_went: null, takeaway: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Completed")).toBeVisible();
    await expect(canvas.queryByText("They asked")).not.toBeInTheDocument();
  },
};

export const CompletedWithShortNotes: Story = {
  args: { interview: { ...completed, what_they_asked: null, takeaway: null, how_it_went: "Went well." } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Went well.")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Show all notes" })).not.toBeInTheDocument();
  },
};

export const CompletedWithNotes: Story = {
  args: { interview: completed },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Completed")).toBeVisible();
    await expect(canvas.getByText(/^Rambled on the roadmap question/)).toBeVisible();
    await expect(canvas.getByRole("list", { name: "They asked" })).toBeVisible();
    await expect(canvas.getByText("Lead with the decision, then the trade-off, then what I would measure.")).toBeVisible();
  },
};

export const NotesFoldedOnAPhone: Story = {
  args: { interview: completed },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Show all notes" })).toBeVisible();
    await expect(canvas.getByText(/^Rambled on the roadmap question/)).not.toBeVisible();
    await expect(canvas.getByRole("list", { name: "They asked", hidden: true })).not.toBeVisible();
  },
};

export const NotesOpenOnAPhone: Story = {
  args: { interview: completed },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show all notes" }));
    await expect(canvas.getByText(/^Rambled on the roadmap question/)).toBeVisible();
    await expect(canvas.getByRole("list", { name: "They asked" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Show less" })).toBeVisible();
  },
};

export const Cancelled: Story = {
  args: { interview: { ...ahead, cancelled: true, takeaway: "Ask who decides." } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Technical Deep-Dive")).toBeVisible();
    await expect(canvas.queryByText("Completed")).not.toBeInTheDocument();
    await expect(canvas.getByText("Ask who decides.")).toBeVisible();
    await expect(await canvas.findByText("11:00 AM")).toBeVisible();
  },
};

export const CancelledWithoutADate: Story = {
  args: { interview: { ...ahead, at: null, cancelled: true, takeaway: "Ask who decides." } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Technical Deep-Dive")).toBeVisible();
    await expect(canvas.queryByText("Completed")).not.toBeInTheDocument();
    await expect(canvas.getByText("Ask who decides.")).toBeVisible();
    await expect(canvasElement.querySelector("time")).toBeNull();
  },
};

export const DateTbd: Story = {
  args: { interview: { ...ahead, at: null } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Technical Deep-Dive")).toBeVisible();
    await expect(canvasElement.querySelector("time")).toBeNull();
  },
};

export const LongText: Story = {
  args: {
    interview: {
      ...completed,
      title: "Strategic Alignment with the Senior Director of Platform Engineering and Developer Experience",
      how_it_went: "https://docs.example.com/notes/2026/a-very-long-link-to-the-interview-retrospective-that-never-breaks-on-its-own",
      what_they_asked: null,
      takeaway: null,
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
