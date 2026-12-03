import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { roundsReached, type JourneyApplication } from "@/lib/journey";
import { journey, NARROW } from "@/test/pages";
import { JourneyRounds } from "@/features/journey/journey-rounds/journey-rounds";

// The journey's How far they've got, from Alex's journey.

const rounds = roundsReached(journey.applications);

const long: JourneyApplication = {
  ...journey.applications[0],
  company: "The Extraordinarily Long-Named Biotechnology and Agricultural Research Collective",
};

const meta = {
  component: JourneyRounds,
  args: { title: "How far Alex has got", rounds },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof JourneyRounds>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FromTheJourney: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "How far Alex has got" })).toBeVisible();
    const rows = within(canvas.getByRole("list", { name: "Round reached" })).getAllByRole("listitem");
    // Each row's company and round as text, for a screen reader and a phone alike.
    await expect(rows.map((row) => row.textContent)).toEqual(
      rounds.map(({ application, round }) => `${application.company}Round ${round}`),
    );
  },
};

export const Phone: Story = {
  ...NARROW,
  args: { rounds: [{ application: long, round: 4 }, ...rounds] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Round 4")).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
