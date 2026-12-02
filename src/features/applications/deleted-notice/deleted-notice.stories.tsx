import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { DELETED_PARAM } from "@/lib/routes";
import { DeletedNotice } from "@/features/applications/deleted-notice/deleted-notice";

/**
 * Each story names its own query: Storybook deep-merges parameters, so a query on the meta would
 * reach NothingDeleted too, whatever it sets.
 */
function opened(query: Record<string, string>) {
  return { nextjs: { appDirectory: true, navigation: { pathname: "/applications/lumen", query } } };
}

const meta = {
  component: DeletedNotice,
  decorators: [(Story) => <div className="max-w-4xl">{Story()}</div>],
} satisfies Meta<typeof DeletedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InterviewDeleted: Story = {
  parameters: opened({ [DELETED_PARAM]: "interview" }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Interview deleted")).toBeVisible();
    await expect(canvas.getByRole("status")).toHaveTextContent("Interview deleted");
  },
};

export const OnAPhone: Story = {
  parameters: opened({ [DELETED_PARAM]: "interview" }),
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Interview deleted")).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const NothingDeleted: Story = {
  parameters: opened({}),
  play: async ({ canvas }) => {
    // Past the frame the notice waits for, the live region is still on the page, empty and hidden.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    await expect(canvas.getByRole("status")).toHaveClass("sr-only");
  },
};
