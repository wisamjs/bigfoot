import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import type { RepeatedQuestion } from "@/lib/repeated-questions";
import { RepeatedQuestions } from "@/features/reports/repeated-questions/repeated-questions";

// Reports' Improve tab card, given its questions as worked out from the applications
// (src/lib/repeated-questions.ts), most often first.

const questions: RepeatedQuestion[] = [
  { text: "Why are you leaving your current role?", times: 5, companies: 5, categories: ["recruiter"] },
  { text: "Tell me about a time you disagreed with a peer", times: 4, companies: 3, categories: ["hiring_manager", "collaboration"] },
  { text: "Design a rate limiter", times: 3, companies: 3, categories: ["system_design"] },
  { text: "How would you shard this table?", times: 2, companies: 2, categories: ["system_design"] },
  {
    text: "Walk us through the riskiest migration you led, what you would do differently, and how you knew it was done",
    times: 2,
    companies: 1,
    categories: ["project_deep_dive", "technical", "system_design"],
  },
];

const meta = {
  component: RepeatedQuestions,
  args: { questions, category: null },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof RepeatedQuestions>;

export default meta;
type Story = StoryObj<typeof meta>;

const card = (canvas: HTMLElement) => within(within(canvas).getByRole("region", { name: "Questions you keep getting" }));
const rows = (canvas: HTMLElement) =>
  within(card(canvas).getByRole("list", { name: "Questions you keep getting" })).getAllByRole("listitem");

export const WithData: Story = {
  play: async ({ canvasElement }) => {
    await expect(rows(canvasElement).map((row) => row.textContent)).toEqual([
      "Why are you leaving your current role?Recruiter5 times · 5 companies",
      "Tell me about a time you disagreed with a peerHiring managerCollaboration4 times · 3 companies",
      "Design a rate limiterSystem design3 times · 3 companies",
    ]);
    await expect(card(canvasElement).getByRole("button", { name: "See all 5 questions" })).toHaveAttribute("aria-expanded", "false");
  },
};

export const Expanded: Story = {
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(card(canvasElement).getByRole("button", { name: "See all 5 questions" }));
    await expect(rows(canvasElement)).toHaveLength(5);
    await expect(rows(canvasElement)[4]).toHaveTextContent(/2 times · 1 company$/);
    await expect(card(canvasElement).getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");
  },
};

export const Few: Story = {
  args: { questions: questions.slice(2, 4) },
  play: async ({ canvasElement }) => {
    await expect(rows(canvasElement)).toHaveLength(2);
    await expect(card(canvasElement).queryByRole("button")).not.toBeInTheDocument();
  },
};

export const Filtered: Story = {
  args: { questions: questions.filter((q) => q.categories.includes("system_design")), category: "system_design" },
  play: async ({ canvasElement }) => {
    await expect(card(canvasElement).getByText(/^Showing System design questions ·/)).toBeVisible();
    await expect(card(canvasElement).getByRole("button", { name: "Show all" })).toBeVisible();
    await expect(rows(canvasElement)).toHaveLength(3);
  },
};

export const Empty: Story = {
  args: { questions: [] },
  play: async ({ canvasElement }) => {
    await expect(
      card(canvasElement).getByText(
        "Questions show here once an interviewer asks one you’ve heard before. Write what they asked on each interview’s page, one question per line.",
      ),
    ).toBeVisible();
    await expect(card(canvasElement).queryByRole("list")).not.toBeInTheDocument();
  },
};

export const FilteredEmpty: Story = {
  args: { questions: [], category: "culture" },
  play: async ({ canvasElement }) => {
    await expect(card(canvasElement).getByText(/^Showing Culture questions ·/)).toBeVisible();
    await expect(card(canvasElement).getByText(/^Questions show here once/)).toBeVisible();
  },
};
