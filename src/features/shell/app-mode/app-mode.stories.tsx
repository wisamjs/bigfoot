import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { signOutAction } from "@/app/actions";
import { Button } from "@/components/ui";
import { AppModeProvider, SERVER_ACTIONS, useAppActions, useDemo } from "@/features/shell/app-mode/app-mode";

// Where a page's changes go: the Server Actions (mocked in Storybook), or the Demo's own, which
// keep them in the browser. Shown through a Sign out button, as the account menu gives it.

function SignOut() {
  const { signOutAction: signOut } = useAppActions();
  const demo = useDemo();
  return <Button onClick={() => void signOut()}>{demo ? "Leave the Demo" : "Sign out"}</Button>;
}

const meta = { component: SignOut } satisfies Meta<typeof SignOut>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedIn: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(signOutAction).toHaveBeenCalled());
  },
};

const leave = fn(async () => {});

export const InTheDemo: Story = {
  decorators: [
    (Story) => (
      <AppModeProvider
        actions={{ ...SERVER_ACTIONS, signOutAction: leave }}
        demo={{ requestReset: fn(), download: fn(), persistent: true }}
      >
        <Story />
      </AppModeProvider>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Leave the Demo" }));
    await waitFor(() => expect(leave).toHaveBeenCalled());
    await expect(signOutAction).not.toHaveBeenCalled();
  },
};
