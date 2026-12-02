import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { CategoryBadge } from "@/components/shared/category-badge/category-badge";
import { categoryLabel, INTERVIEW_CATEGORIES } from "@/lib/applications";

const meta = {
  component: CategoryBadge,
  args: { category: "hiring_manager" },
  argTypes: { category: { control: "select", options: INTERVIEW_CATEGORIES } },
} satisfies Meta<typeof CategoryBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const HiringManager: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Hiring manager")).toBeVisible();
  },
};

export const Categories: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {INTERVIEW_CATEGORIES.map((category) => (
        <CategoryBadge key={category} category={category} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(INTERVIEW_CATEGORIES.map((category) => canvas.getByText(categoryLabel(category)).textContent)).toEqual(
      INTERVIEW_CATEGORIES.map(categoryLabel),
    );
  },
};
