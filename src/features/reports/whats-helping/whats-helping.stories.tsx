import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { WhatsHelping } from "@/features/reports/whats-helping/whats-helping";
import type { WhatsHelping as Helping } from "@/lib/whats-helping";

const helping: Helping = {
  prepNotes: { with: { passed: 11, known: 14 }, without: { passed: 4, known: 9 } },
  takeaways: [
    { category: "hiring_manager", before: { passed: 2, known: 4 }, after: { passed: 3, known: 3 } },
    { category: "system_design", before: { passed: 1, known: 3 }, after: { passed: 0, known: 2 } },
  ],
};

const meta = {
  component: WhatsHelping,
  args: { helping, tables: false },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof WhatsHelping>;

export default meta;
type Story = StoryObj<typeof meta>;

const noSidewaysScroll = async (canvasElement: HTMLElement) => {
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
};

export const WithData: Story = {
  play: async ({ canvas }) => {
    const prep = within(canvas.getByRole("list", { name: "Pass rate with prep notes and without" })).getAllByRole("listitem");
    await expect(prep.map((row) => row.textContent)).toEqual(["With prep notes11 of 14", "Without4 of 9"]);
    // Bars are the pass rate itself, not a share of the longer one.
    await expect(prep[0].querySelector<HTMLElement>(".bg-brand")!.style.width).toBe("79%");
    await expect(prep[1].querySelector<HTMLElement>(".bg-line-brand-subtle")!.style.width).toBe("44%");
    const takeaways = within(canvas.getByRole("list", { name: "Before and after your first takeaway" })).getAllByRole("listitem");
    await expect(takeaways.map((row) => row.textContent)).toEqual([
      "Hiring managerBefore: 2 of 4after: 3 of 3",
      "System designBefore: 1 of 3after: 0 of 2",
    ]);
    // After is a success badge only where it went up.
    await expect(within(takeaways[0]).getByText("3 of 3").parentElement).toHaveClass("bg-success-soft");
    await expect(within(takeaways[1]).getByText("0 of 2").parentElement).not.toHaveClass("bg-success-soft");
  },
};

export const TooFewWithPrepNotes: Story = {
  args: { helping: { ...helping, prepNotes: { with: null, without: { passed: 4, known: 9 } } } },
  play: async ({ canvas }) => {
    const prep = within(canvas.getByRole("list", { name: "Pass rate with prep notes and without" })).getAllByRole("listitem");
    await expect(prep[0]).toHaveTextContent(/^With prep notesToo few to tell yet$/);
    await expect(prep[0].querySelector(".rounded-full")).toBeNull();
    await expect(canvas.getByRole("list", { name: "Before and after your first takeaway" })).toBeVisible();
  },
};

export const NoTakeawaysYet: Story = {
  args: { helping: { ...helping, takeaways: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("heading", { name: "Before and after your first takeaway" })).not.toBeInTheDocument();
  },
};

export const Tables: Story = {
  args: { tables: true },
  play: async ({ canvas }) => {
    const prep = canvas.getByRole("table", { name: "Pass rate with prep notes and without" });
    await expect(within(prep).getByRole("row", { name: "With prep notes 11 of 14" })).toBeInTheDocument();
    const takeaways = canvas.getByRole("table", { name: "Before and after your first takeaway" });
    await expect(within(takeaways).getByRole("row", { name: "Hiring manager 2 of 4 3 of 3" })).toBeInTheDocument();
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { name: "What’s helping" })).toBeVisible();
    await noSidewaysScroll(canvasElement);
  },
};

export const NarrowTooFew: Story = { ...Narrow, args: TooFewWithPrepNotes.args };

export const Dark: Story = { ...WithData, globals: { theme: "dark" } };
