import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { DELETED_PARAM } from "@/lib/routes";
import { DeletedNotice } from "@/features/applications/deleted-notice/deleted-notice";

const meta = {
  component: DeletedNotice,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications/lumen", query: { [DELETED_PARAM]: "interview" } } } },
  decorators: [(Story) => <div className="max-w-4xl">{Story()}</div>],
} satisfies Meta<typeof DeletedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InterviewDeleted: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Interview deleted")).toBeVisible();
    await expect(canvas.getByRole("status")).toHaveTextContent("Interview deleted");
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Interview deleted")).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const NothingDeleted: Story = {
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/applications/lumen" } } },
  play: async ({ canvas }) => {
    // The live region is on the page, empty and hidden, ready for the text.
    await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    await expect(canvas.getByRole("status")).toHaveClass("sr-only");
  },
};
