import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import type { CategoryRecord as RecordData } from "@/lib/repeated-questions";
import { CategoryRecord } from "@/features/applications/category-record/category-record";

// Beside an upcoming interview's prep notes, given its record as worked out from every application
// (src/lib/repeated-questions.ts). The interview page leaves it out with too few rounds and no repeated question.

const designRecord: RecordData = {
  category: "system_design",
  passRate: { category: "system_design", passed: 1, known: 5 },
  questions: [
    { text: "Design a rate limiter", times: 3, companies: 3, categories: ["system_design"] },
    { text: "How would you shard this table?", times: 2, companies: 2, categories: ["system_design"] },
    {
      text: "What would you monitor first, and how would you know it was working end to end?",
      times: 2,
      companies: 1,
      categories: ["system_design"],
    },
  ],
};

const meta = {
  component: CategoryRecord,
  args: { record: designRecord },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof CategoryRecord>;

export default meta;
type Story = StoryObj<typeof meta>;

const card = (canvas: HTMLElement) => within(canvas).getByRole("region", { name: /^Your System design rounds/ });

export const WithData: Story = {
  play: async ({ canvasElement }) => {
    const region = card(canvasElement);
    await expect(within(region).getByRole("heading", { level: 2, name: "Passed 1 of 5" })).toBeVisible();
    const rows = within(within(region).getByRole("list", { name: "What System design interviews asked most" })).getAllByRole("listitem");
    await expect(rows.map((row) => row.textContent)).toEqual([
      "Design a rate limiter3 times",
      "How would you shard this table?2 times",
      "What would you monitor first, and how would you know it was working end to end?2 times",
    ]);
    await expect(within(region).getByRole("link", { name: "All System design questions" })).toHaveAttribute(
      "href",
      "/reports?tab=improve&category=system_design",
    );
  },
};

export const TooFewToTell: Story = {
  args: { record: { ...designRecord, passRate: null, questions: designRecord.questions.slice(1, 2) } },
  play: async ({ canvasElement }) => {
    const region = card(canvasElement);
    await expect(within(region).getByRole("heading", { level: 2, name: "Too few to tell yet" })).toBeVisible();
    await expect(within(region).getAllByRole("listitem")).toHaveLength(1);
  },
};

export const NoRepeatedQuestion: Story = {
  args: { record: { ...designRecord, questions: [] } },
  play: async ({ canvasElement }) => {
    const region = card(canvasElement);
    await expect(within(region).getByText("No question asked twice yet.")).toBeVisible();
    await expect(within(region).queryByRole("link")).not.toBeInTheDocument();
  },
};
