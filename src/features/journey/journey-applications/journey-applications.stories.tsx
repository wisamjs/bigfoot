import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { journey, NARROW, NOW } from "@/test/pages";
import { JourneyApplications } from "@/features/journey/journey-applications/journey-applications";

// The journey's Where things stand card, from Alex's journey at the stories' fixed today.

/** Rows draw progress and Next twice, stacked for a phone and in columns wider: the ones showing. */
const showing = (elements: HTMLElement[]) => elements.filter((element) => element.checkVisibility());

const meta = {
  component: JourneyApplications,
  args: { applications: journey.applications, now: NOW },
} satisfies Meta<typeof JourneyApplications>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {
  globals: { viewport: { value: "wide", isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Where things stand" })).toBeVisible();
    const headers = canvas.getAllByRole("columnheader");
    await expect(headers.map((header) => header.textContent)).toEqual(["Company", "Progress", "Next"]);
    await expect(headers[0]).toBeVisible();
    await expect(journey.applications.map((app) => showing(canvas.getAllByText(app.company)).length)).toEqual(
      journey.applications.map(() => 1),
    );
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvas, canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expect(journey.applications.map((app) => showing(canvas.getAllByText(app.company)).length)).toEqual(
      journey.applications.map(() => 1),
    );
  },
};

export const Empty: Story = {
  args: { applications: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No applications active right now.")).toBeVisible();
    await expect(canvas.queryByRole("table")).not.toBeInTheDocument();
  },
};

export const EmptyPhone: Story = { ...Empty, ...NARROW };

export const LongText: Story = {
  ...NARROW,
  args: {
    applications: [
      {
        company: "The Extraordinarily Long-Named Biotechnology and Agricultural Research Collective",
        company_number: 9,
        title: "Senior Director of Engineering, Machine Learning Infrastructure and Developer Platforms",
        applied_on: journey.applications[0].applied_on,
        offer: false,
        is_waiting: true,
        waiting_since: journey.applications[0].applied_on,
        interviews: [],
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
