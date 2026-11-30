import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { LoadingRegion, Skeleton, TextSkeleton } from "@/components/ui/skeleton/skeleton";
import { Card } from "@/components/ui/card/card";

const meta = {
  component: Skeleton,
  args: { className: "block h-5 w-48" },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** In a line of text, holding the place of a date until it loads, so nothing moves when it does. */
export const InText: Story = {
  render: () => (
    <p className="m-0 text-base text-body">
      Interview scheduled · <TextSkeleton className="w-16" />
    </p>
  ),
};

/** A card's loading state: the heading stays real, only the data is shapes. */
export const InLoadingRegion: Story = {
  render: () => (
    <LoadingRegion label="Loading your applications">
      <Card className="flex max-w-md flex-col gap-3 p-6">
        <h2 className="m-0 text-xl font-bold text-heading">Applications</h2>
        <Skeleton className="block h-5 w-2/3" />
        <Skeleton className="block h-4 w-1/2" />
        <Skeleton className="block h-4 w-5/6" />
      </Card>
    </LoadingRegion>
  ),
};
