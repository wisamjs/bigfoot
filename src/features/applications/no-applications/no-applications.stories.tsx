import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { Card } from "@/components/ui";
import { ClearFilter } from "@/features/applications/progress-filter/progress-filter";
import { NoApplications, NoMatchingApplications, NoPostings } from "@/features/applications/no-applications/no-applications";

const meta = {
  component: NoApplications,
  decorators: [
    (Story) => (
      <Card edge="brand" className="max-w-4xl">
        {Story()}
      </Card>
    ),
  ],
} satisfies Meta<typeof NoApplications>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { globals: { viewport: { value: "mobile1", isRotated: false } } };

export const NoApplicationsYet: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Your search starts here" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Add your first application" })).toBeVisible();
  },
};
export const NoApplicationsYetPhone: Story = { ...NoApplicationsYet, ...phone };

export const NoPostingsYet: Story = {
  render: () => <NoPostings />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "No postings yet" })).toBeVisible();
    await expect(canvas.getByText("Postings you save show up here.")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Save posting" })).toBeVisible();
  },
};

const onClear = fn();

export const NothingMatchesTheFilter: Story = {
  render: () => <NoMatchingApplications label="Offer" action={<ClearFilter variant="brand" onClear={onClear} />} />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "No Offer applications right now" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Clear filter" }));
    await expect(onClear).toHaveBeenCalled();
  },
};
export const NothingMatchesTheFilterPhone: Story = { ...NothingMatchesTheFilter, ...phone };

export const NothingMatchesALongLabel: Story = {
  render: () => <NoMatchingApplications label="Next round · date TBD" action={<ClearFilter variant="brand" onClear={onClear} />} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "No Next round · date TBD applications right now" })).toBeVisible();
  },
};
