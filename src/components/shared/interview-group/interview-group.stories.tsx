import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, within } from "storybook/test";
import { Card, ItemGroup } from "@/components/ui";
import { InterviewItem } from "@/components/shared/interview-item/interview-item";
import { InterviewGroup, InterviewGroupSkeleton } from "@/components/shared/interview-group/interview-group";
import { interviewCount } from "@/lib/format";
import { MOBILE, on } from "@/test/pages";

// Midday local time, so the tiles read the same days in every time zone. Its placement props are a
// union (edge or padded), so each story renders its own group rather than taking args.

const rows = [
  { at: on(7, 12), title: "Technical screen", company: "Birch Labs" },
  { at: on(9, 12), title: "System design", company: "Cedar & Co" },
  { at: on(12, 12), title: "Hiring manager", company: "Aspen Health" },
];

const list = (
  <ItemGroup className="gap-0.5 px-1 pb-3 sm:px-3">
    {rows.map((row) => (
      <InterviewItem key={row.title} tile={{ at: row.at }} title={row.title} subtitle={row.company} />
    ))}
  </ItemGroup>
);

type Props = ComponentProps<typeof InterviewGroup>;

/** The story's group: its own props over the heading, count, and list the stories share. */
function group(props: Partial<Props>) {
  return function Group() {
    return (
      <InterviewGroup
        {...({ id: "group-story", title: "Next 2 weeks", count: interviewCount(rows.length), children: list, ...props } as Props)}
      />
    );
  };
}

const meta = {
  component: InterviewGroup,
  decorators: [
    (Story) => (
      <Card className="max-w-2xl">
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof InterviewGroup>;

export default meta;
type Story = StoryObj<Meta>;

export const WithCount: Story = {
  render: group({}),
  play: async ({ canvas }) => {
    const group = canvas.getByRole("region", { name: "Next 2 weeks" });
    await expect(within(group).getByRole("heading", { level: 3, name: "Next 2 weeks" })).toBeVisible();
    await expect(within(group).getByText("3 interviews")).toBeVisible();
  },
};

export const WithoutCount: Story = {
  render: group({ title: "After that", count: undefined }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/interviews?$/)).toBeNull();
  },
};

export const Ruled: Story = { render: group({ ruled: true }) };

export const RuledWide: Story = { render: group({ title: "After that", count: interviewCount(2, { more: true }), ruled: "wide" }) };

export const RuledWidePhone: Story = { ...MOBILE, render: RuledWide.render };

export const LevelTwo: Story = {
  render: group({ title: "Coming up", level: 2 }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Coming up" })).toBeVisible();
  },
};

export const LevelThree: Story = {
  render: group({ level: 3 }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 3, name: "Next 2 weeks" })).toBeVisible();
  },
};

export const Padded: Story = {
  render: () => (
    <div className="flex flex-col px-5 py-6 sm:px-8 sm:py-7">
      <InterviewGroup id="group-later" title="Later" padded>
        {list}
      </InterviewGroup>
      <InterviewGroup id="group-completed" title="Completed" padded>
        {list}
      </InterviewGroup>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Later" })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Completed" })).toBeVisible();
  },
};

export const Loading: Story = {
  render: () => <InterviewGroupSkeleton ruled>{list}</InterviewGroupSkeleton>,
};
