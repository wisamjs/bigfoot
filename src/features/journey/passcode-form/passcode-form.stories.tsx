import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, userEvent, waitFor } from "storybook/test";
import { expectBigfootClear } from "@/test/art";
import { openJourneyAction } from "@/app/journey/[id]/actions";
import { PasscodeForm } from "@/features/journey/passcode-form/passcode-form";

// A share link's passcode page. The Server Action is mocked (src/app/journey/[id]/__mocks__/actions.ts):
// it answers "wrong" unless a story says otherwise. The right passcode reloads the page on the server,
// which a story can't, so the journey has its own stories.

const meta = {
  component: PasscodeForm,
  args: { id: "k7Qm2x9PaB", sharedBy: "Wisam Zaghal" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PasscodeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EnterPasscode: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Wisam shared a job search with you" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "See Wisam’s progress" })).toBeEnabled();
    await expect(canvas.getByText("Don’t have it? Ask Wisam for the passcode.")).toBeVisible();
    await expect(canvas.getByText("Private, view-only link")).toBeVisible();
  },
};

export const BigfootLight: Story = {
  globals: { theme: "light", viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const art = canvasElement.querySelector('img[src*="bigfoot-peek-right"]');
    await expect(art).toHaveAttribute("alt", "");
    await expect(art).toBeVisible();
  },
};

export const BigfootPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectBigfootClear(canvasElement, "bigfoot-peek-right");
  },
};

export const ShowPasscode: Story = {
  play: async ({ canvas }) => {
    const field = canvas.getByLabelText("Passcode");
    await userEvent.type(field, "maple-river-42");
    await expect(field).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "Show passcode" }));
    await expect(field).toHaveAttribute("type", "text");
  },
};

export const WrongPasscode: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Passcode"), "otter-lake-7");
    await userEvent.click(canvas.getByRole("button", { name: "See Wisam’s progress" }));
    const error = await canvas.findByText("That passcode didn’t match. Check the message from Wisam and try again.");
    await expect(error).toBeVisible();
    await expect(canvas.getByLabelText("Passcode")).toHaveAttribute("aria-invalid", "true");
    await expect(openJourneyAction).toHaveBeenCalledWith("k7Qm2x9PaB", { status: "idle" }, expect.any(FormData));
  },
};

export const LockedAfterATry: Story = {
  beforeEach: () => {
    mocked(openJourneyAction).mockResolvedValue({ status: "locked" });
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Passcode"), "otter-lake-7");
    await userEvent.click(canvas.getByRole("button", { name: "See Wisam’s progress" }));
    await expect(await canvas.findByText("Too many tries. Try again in 15 minutes.")).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("button", { name: "See Wisam’s progress" })).toBeDisabled());
  },
};

export const Locked: Story = {
  args: { locked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Too many tries. Try again in 15 minutes.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "See Wisam’s progress" })).toBeDisabled();
    await expect(canvas.getByLabelText("Passcode")).toBeDisabled();
  },
};

export const ServerUnreachable: Story = {
  beforeEach: () => {
    mocked(openJourneyAction).mockResolvedValue({ status: "error" });
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Passcode"), "maple-river-42");
    await userEvent.click(canvas.getByRole("button", { name: "See Wisam’s progress" }));
    await expect(await canvas.findByText("Couldn’t reach Bigfoot’s server. Try again.")).toBeVisible();
  },
};

export const RateLimited: Story = {
  beforeEach: () => {
    mocked(openJourneyAction).mockRejectedValue(new Error("An unexpected response was received from the server."));
  },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Passcode"), "maple-river-42");
    await userEvent.click(canvas.getByRole("button", { name: "See Wisam’s progress" }));
    await expect(await canvas.findByText("Too many tries from this network. Wait a minute and try again.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "See Wisam’s progress" })).toBeEnabled();
  },
};

export const NoName: Story = {
  args: { sharedBy: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "A job search was shared with you" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "See the progress" })).toBeVisible();
  },
};
