import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { AppModeProvider, SERVER_ACTIONS } from "@/features/shell";
import { DataDownload } from "@/features/account/data-download/data-download";

// Download my data's buttons: the export route's file, or in the Demo, the same file built in the browser.

const meta = {
  component: DataDownload,
  args: { format: "csv", label: "CSV", hintId: "csv-hint" },
  decorators: [
    (Story) => (
      <div>
        <Story />
        <p id="csv-hint">A spreadsheet of your applications, one per row.</p>
      </div>
    ),
  ],
} satisfies Meta<typeof DataDownload>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedIn: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "Download CSV" });
    await expect(link).toHaveAttribute("href", "/account/export?format=csv");
    await expect(link).toHaveAccessibleDescription("A spreadsheet of your applications, one per row.");
  },
};

const download = fn();

export const InTheDemo: Story = {
  args: { format: "json", label: "JSON" },
  decorators: [
    (Story) => (
      <AppModeProvider actions={SERVER_ACTIONS} demo={{ requestReset: fn(), download, persistent: true }}>
        <Story />
      </AppModeProvider>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    // A button, not a link: nothing is fetched from Bigfoot.
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Download JSON" }));
    await expect(download).toHaveBeenCalledWith("json");
  },
};
