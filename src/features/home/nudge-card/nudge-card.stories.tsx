import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { applications, calmApplications, bookedApplications, kestrel } from "@/test/pages";
import { NudgeCard } from "@/features/home/nudge-card/nudge-card";

// Home's nudge, worked out from the applications at the Pages stories' fixed today
// (src/test/pages.ts). Pages/Home shows it in place, at every width.

const meta = {
  component: NudgeCard,
  args: { applications },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/home" } } },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
} satisfies Meta<typeof NudgeCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DrySpell: Story = {
  play: async ({ canvas }) => {
    const card = await canvas.findByRole("region", { name: "Nothing booked after Nov 29" });
    await expect(card).toHaveTextContent("You usually get a first interview 9 days after applying. 0 of your 2 sent this week.");
    await expect(canvas.getByRole("progressbar", { name: "0 of 2 sent this week" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "See reports" })).toHaveAttribute("href", "/reports");
  },
};

export const GoneQuiet: Story = {
  args: { applications: bookedApplications },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "Fernway Health: 13 days since round 1" })).toHaveTextContent(
      "Your rounds are usually 5 days apart.",
    );
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
};

export const Ghosted: Story = {
  args: { applications: [...calmApplications, kestrel] },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "1 application is Ghosted" })).toHaveTextContent(
      "Past your usual 23 days for a reply.",
    );
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
  },
};

export const WeeklyTarget: Story = {
  args: { applications: calmApplications },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("region", { name: "0 of 2 sent this week" })).toHaveTextContent(
      "At your rates, one offer takes about 6 applications.",
    );
    await expect(canvas.getByRole("progressbar", { name: "0 of 2 sent this week" })).toBeVisible();
  },
};

export const NoneApplies: Story = {
  args: { applications: calmApplications.filter((app) => app.id !== "cobalt") },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("section")).toBeNull();
  },
};
