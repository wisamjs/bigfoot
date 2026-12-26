import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, waitFor, within } from "storybook/test";
import { Link } from "@/components/shared";
import { DemoBanner } from "@/features/demo/demo-banner/demo-banner";
import { DemoProvider } from "@/features/demo/demo-provider/demo-provider";
import { changeDemo, demoSnapshot, resetDemo } from "@/lib/demo-store";

// What the Demo gives the pages under it: links under /demo, and Reset Demo's question, which puts
// back fresh made-up data.

const meta = {
  component: DemoProvider,
  args: {
    children: (
      <>
        <DemoBanner />
        <Link href="/applications">Applications</Link>
      </>
    ),
  },
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: "/demo/home" } } },
  beforeEach: () => {
    resetDemo();
  },
} satisfies Meta<typeof DemoProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Links: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Applications" })).toHaveAttribute("href", "/demo/applications");
  },
};

export const ResetDemo: Story = {
  play: async ({ canvas, userEvent }) => {
    changeDemo((data) => ({ ...data, applications: [] }));
    await expect(demoSnapshot().data.applications).toHaveLength(0);
    await userEvent.click(canvas.getByRole("button", { name: "Reset Demo" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Reset the Demo?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Reset Demo" }));
    await waitFor(() => expect(demoSnapshot().data.applications.length).toBeGreaterThan(0));
  },
};
