import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { DemoBanner } from "@/features/demo/demo-banner/demo-banner";
import { DemoHome } from "@/features/demo/demo-pages/demo-pages";
import { DemoProvider } from "@/features/demo/demo-provider/demo-provider";
import { resetDemo } from "@/lib/demo-store";
import { MOBILE, NARROW, PAGE } from "@/test/pages";

// Demo Home, whole, as /demo/home renders it: Robin Park's made-up data, fresh for each story and
// dated from today, under the Demo's banner.

const meta = {
  title: "Pages/Demo Home",
  component: DemoHome,
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/demo/home" } } },
  beforeEach: () => {
    resetDemo();
  },
  decorators: [
    (Story) => (
      <DemoProvider>
        <DemoBanner />
        <Story />
      </DemoProvider>
    ),
  ],
} satisfies Meta<typeof DemoHome>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Next up · Tomorrow", { exact: false })).toBeVisible();
    await expect(canvas.getByText("Robin Park")).toBeVisible();
    // Every link stays in the Demo.
    await expect(canvas.getByRole("link", { name: /View all interviews/ })).toHaveAttribute("href", "/demo/interviews");
  },
};

export const Phone: Story = { ...MOBILE };

export const Narrow: Story = { ...NARROW };
