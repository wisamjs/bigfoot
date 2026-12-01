import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor } from "storybook/test";
import { deleteAccountAction } from "@/app/account/actions";
import { DeleteAccountForm } from "@/features/account/delete-account-form/delete-account-form";

// The Account page's Delete account form. Server Actions are mocked
// (src/app/account/__mocks__/actions.ts) and succeed unless a story says otherwise.
const meta = {
  component: DeleteAccountForm,
} satisfies Meta<typeof DeleteAccountForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Delete my account" })).toBeDisabled();
  },
};

export const Confirmed: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Type DELETE to confirm" }), "DELETE");
    const button = canvas.getByRole("button", { name: "Delete my account" });
    await expect(button).toBeEnabled();
    await userEvent.click(button);
    await waitFor(() => expect(deleteAccountAction).toHaveBeenCalled());
  },
};

export const DeleteFails: Story = {
  beforeEach: () => {
    mocked(deleteAccountAction).mockResolvedValue({ error: "Couldn’t reach Bigfoot’s server. Nothing was deleted. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Type DELETE to confirm" }), "DELETE");
    await userEvent.click(canvas.getByRole("button", { name: "Delete my account" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Nothing was deleted");
  },
};
