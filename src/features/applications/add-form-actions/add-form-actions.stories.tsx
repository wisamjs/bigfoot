import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { useSaveStatus, type SaveResult } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";

// The foot of an add form: its save status, its submit button, and a second way to add. Submitting
// runs `add` through the form's own save tracker, as Add application and Add interview do.

type Props = Omit<ComponentProps<typeof AddFormActions>, "tracker"> & { add: () => Promise<SaveResult> };

/** The foot inside a form whose submit runs `add`. */
function Foot({ add, ...props }: Props) {
  const tracker = useSaveStatus();
  return (
    <form
      aria-label="New interview"
      onSubmit={(e) => {
        e.preventDefault();
        if (!tracker.saving) void tracker.run(add);
      }}
    >
      <AddFormActions tracker={tracker} {...props} />
    </form>
  );
}

const meta = {
  component: Foot,
  args: {
    label: "New interview",
    submitText: "Add interview",
    add: fn((): Promise<SaveResult> => new Promise(() => {})),
  },
} satisfies Meta<typeof Foot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add interview" })).toHaveAttribute("type", "submit");
    await expect(canvas.queryByRole("button", { name: "Save posting" })).not.toBeInTheDocument();
  },
};

export const PagePhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    // On a phone the foot sticks to the bottom of the screen, in reach on a long form.
    await expect(canvas.getByRole("button", { name: "Add interview" }).parentElement?.parentElement).toHaveClass("sticky");
  },
};

const dialog: Story["args"] = {
  label: "New application",
  submitText: "Add application",
  otherAdd: { text: "Save posting", onClick: fn() },
  place: "dialog",
};

export const Dialog: Story = {
  args: dialog,
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Add application" });
    const save = canvas.getByRole("button", { name: "Save posting" });
    // The second way to add sits to the left of the submit.
    await expect(save.getBoundingClientRect().right).toBeLessThanOrEqual(add.getBoundingClientRect().left);
  },
};

export const DialogPhone: Story = {
  args: dialog,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    const add = canvas.getByRole("button", { name: "Add application" }).getBoundingClientRect();
    const save = canvas.getByRole("button", { name: "Save posting" }).getBoundingClientRect();
    await expect(save.top).toBeGreaterThanOrEqual(add.bottom);
    await expect(save.width).toBe(add.width);
  },
};

export const OtherAdd: Story = {
  args: dialog,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save posting" }));
    await expect(args.otherAdd?.onClick).toHaveBeenCalled();
  },
};

export const Adding: Story = {
  args: { ...dialog, savingText: "Reading the posting…" },
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole("button", { name: "Add application" });
    await userEvent.click(add);
    await expect(await canvas.findByText("Reading the posting…")).toBeVisible();
    // aria-disabled, not disabled, so the button pressed keeps focus.
    await expect(add).toHaveAttribute("aria-disabled", "true");
    await expect(add).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Save posting" })).toHaveAttribute("aria-disabled", "true");
  },
};

const failing = fn(async (): Promise<SaveResult> => ({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." }));

export const Failed: Story = {
  args: { add: failing },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
    await expect(canvas.getByRole("button", { name: "Retry, New interview" })).toBeVisible();
  },
};

export const FailureShownElsewhere: Story = {
  args: { add: failing, failureShown: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await waitFor(() => expect(args.add).toHaveBeenCalled());
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
};
