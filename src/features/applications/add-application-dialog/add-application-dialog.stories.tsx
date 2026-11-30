import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { createApplicationAction } from "@/app/applications/actions";
import { AddApplicationDialog } from "@/features/applications/add-application-dialog/add-application-dialog";
import { DESKTOP, MOBILE, NARROW } from "@/test/pages";

// Add application over a page (BIG-283): a dialog on wide screens, a sheet on a phone. Server
// Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed unless a story says otherwise.
const meta = {
  component: AddApplicationDialog,
} satisfies Meta<typeof AddApplicationDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The form inside the open dialog or sheet. */
async function form() {
  return screen.findByRole("form", { name: "New application" });
}

/** Wide screens: a dialog asking for the company and title only. */
export const Desktop: Story = {
  ...DESKTOP,
  play: async () => {
    const dialog = await screen.findByRole("dialog", { name: "Add application" });
    await expect(within(dialog).getByRole("textbox", { name: /^Company/ })).toBeVisible();
    await expect(within(dialog).getByRole("textbox", { name: /^Title/ })).toBeVisible();
    await expect(within(dialog).queryByText("Applied")).not.toBeInTheDocument();
    await expect(within(dialog).getByRole("button", { name: "Close" })).toBeVisible();
  },
};

export const DesktopLight: Story = { globals: { ...DESKTOP.globals, theme: "light" } };

/** A phone: a sheet from the bottom, with Add application across it. */
export const Mobile: Story = {
  ...MOBILE,
  play: async () => {
    const add = within(await form()).getByRole("button", { name: "Add application" });
    await expect(add).toBeVisible();
    await expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  },
};

export const MobileLight: Story = { globals: { ...MOBILE.globals, theme: "light" } };

/** The narrowest phone, 320px. */
export const Narrow: Story = { ...NARROW };

/** The company and title, trimmed, with today as the applied date. */
export const Add: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), " Shopify ");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await waitFor(() =>
      expect(createApplicationAction).toHaveBeenCalledWith({
        company: "Shopify",
        title: "Senior Developer",
        applied_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
  },
};

/** Adding with nothing filled in names both missing details and sends nothing. */
export const MissingDetails: Story = {
  ...DESKTOP,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await expect(within(panel).getByRole("textbox", { name: /^Company/ })).toHaveAttribute("aria-invalid", "true");
    await expect(within(panel).getByRole("textbox", { name: /^Title/ })).toHaveAttribute("aria-invalid", "true");
    await expect(within(panel).getByRole("alert")).toHaveTextContent("Enter the company.");
    await expect(createApplicationAction).not.toHaveBeenCalled();
  },
};

/** The server refuses: the dialog stays open, with the reason beside Add application. */
export const AddFails: Story = {
  ...DESKTOP,
  beforeEach: () => {
    mocked(createApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Shopify");
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Title/ }), "Senior Developer");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await expect(await within(panel).findByText(/Couldn’t reach Bigfoot’s server/)).toBeVisible();
  },
};

/** A long company wraps in its field's error and in the sheet, never cut off. */
export const LongTextMobile: Story = {
  ...MOBILE,
  play: async ({ userEvent }) => {
    const panel = await form();
    await userEvent.type(within(panel).getByRole("textbox", { name: /^Company/ }), "Northern Lights Software Engineering Co-operative");
    await userEvent.click(within(panel).getByRole("button", { name: "Add application" }));
    await expect(within(panel).getByRole("alert")).toHaveTextContent("Enter the title.");
  },
};
