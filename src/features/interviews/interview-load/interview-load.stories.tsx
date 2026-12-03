import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { getCompleted, getUpcoming, type Application, type Interview } from "@/lib/applications";
import { interviewLoad } from "@/lib/interview-load";
import { application, interview } from "@/test/applications";
import { DESKTOP, MOBILE, NOW, on } from "@/test/pages";
import { InterviewLoadCard } from "@/features/interviews/interview-load/interview-load";

// The interviews page's Your load, worked out from applications at the stories' today, Wednesday
// 18 November 2026. The Pages/Interviews stories show it on the page.

let ids = 0;

function at(days: number, hour: number): Interview {
  return interview(`i${ids++}`, { at: on(days, hour), completed: days < 0 });
}

function active(...interviews: Interview[]): Application {
  return application(`a${ids++}`, { interviews });
}

function rejected(...interviews: Interview[]): Application {
  return application(`a${ids++}`, { interviews, status: "closed", outcome: "no_offer", cause: "rejected" });
}

/** On two-interview days 2 of 6 passed; on one-interview days, 5 of 6. */
const worseOnBusyDays = [
  rejected(at(-40, 9)),
  rejected(at(-40, 14)),
  rejected(at(-39, 9), at(-39, 14)),
  rejected(at(-38, 9), at(-38, 14)),
  active(at(-30, 10), at(-28, 10), at(-26, 10), at(-24, 10), at(-22, 10), at(-20, 10)),
  rejected(at(-18, 10)),
];

/** Two interviews tomorrow, Thursday, and more over the next weeks. */
const ahead = [active(at(1, 10)), active(at(1, 15)), active(at(6, 11)), active(at(13, 14))];

function loadOf(apps: Application[]) {
  return interviewLoad(getUpcoming(apps), getCompleted(apps), NOW)!;
}

const meta = {
  title: "Interviews/InterviewLoadCard",
  component: InterviewLoadCard,
  args: { load: loadOf([...worseOnBusyDays, ...ahead]) },
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
} satisfies Meta<typeof InterviewLoadCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Warning: Story = {
  ...DESKTOP,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Your load" })).toBeVisible();
    await expect(canvas.getByText("Two on Thursday")).toBeVisible();
    await expect(canvas.getByText("On two-interview days you passed 2 of 6. On one-interview days, 5 of 6.")).toBeVisible();
    const weeks = canvas.getByRole("list", { name: "Scheduled interviews each week" });
    await expect(weeks).toHaveTextContent("This week: 2 interviews");
    await expect(weeks).toHaveTextContent("Week of Nov 23: 1 interview");
    await expect(canvas.getByRole("link", { name: "See reports" })).toHaveAttribute("href", "/reports?tab=progress");
  },
};

export const NoWarning: Story = {
  ...DESKTOP,
  args: { load: loadOf(ahead) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Scheduled interviews each week" })).toBeVisible();
    await expect(canvas.queryByText(/ on Thursday$/)).not.toBeInTheDocument();
  },
};

export const TooFewInterviews: Story = {
  ...DESKTOP,
  args: { load: loadOf([rejected(at(-40, 9)), rejected(at(-40, 14)), active(at(-30, 10), at(-28, 10)), ...ahead]) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Two on Thursday")).not.toBeInTheDocument();
  },
};

export const WarningPhone: Story = {
  ...MOBILE,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Two on Thursday")).toBeVisible();
    // Hidden, so out of the accessibility tree: found by role with `hidden`.
    await expect(canvas.getByRole("list", { hidden: true })).not.toBeVisible();
  },
};

export const NoWarningPhone: Story = {
  ...MOBILE,
  args: NoWarning.args,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Your load")).not.toBeVisible();
  },
};
