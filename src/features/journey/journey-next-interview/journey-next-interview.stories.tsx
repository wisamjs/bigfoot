import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { upcomingJourneyInterviews } from "@/lib/journey";
import { journey, NARROW, NOW, on } from "@/test/pages";
import { JourneyNextInterview } from "@/features/journey/journey-next-interview/journey-next-interview";

// The journey's next interview, from Alex's journey at the stories' fixed today.

const [next] = upcomingJourneyInterviews(journey.applications, NOW);

const meta = {
  component: JourneyNextInterview,
  args: { next, now: NOW },
} satisfies Meta<typeof JourneyNextInterview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: `${next.interview.title} at ${next.application.company}` })).toBeVisible();
    await expect(canvas.getByText(/^Next interview · /)).toBeVisible();
    await expect(canvas.getByText("What this is:")).toBeVisible();
    await expect(canvas.getByText(/your time$/)).toBeVisible();
  },
};

export const Today: Story = {
  args: { next: { ...next, interview: { ...next.interview, at: on(0, 15) } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Next interview · today")).toBeVisible();
  },
};

export const LongText: Story = {
  ...NARROW,
  args: {
    next: {
      application: { ...next.application, company: "The Extraordinarily Long-Named Biotechnology Research Collective" },
      interview: { ...next.interview, title: "Strategic Alignment with the Senior Director of Platform Engineering" },
    },
  },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
