import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { getRouter } from "@storybook/nextjs-vite/navigation.mock";
import { useRef, useState } from "react";
import { expect, waitFor } from "storybook/test";
import { Button, Field, Input } from "@/components/ui";
import { UnsavedChanges, useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

// The leave-without-saving prompt, around a field that reports what's typed and not saved, as
// the application and interview pages' forms do.

/** A Company field that counts as unsaved while it holds anything. */
function CompanyField() {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useUnsavedChanges(value !== "", () => ref.current?.focus());
  return (
    <Field id="company" label="Company">
      <Input id="company" ref={ref} value={value} onChange={(e) => setValue(e.target.value)} />
    </Field>
  );
}

const meta = {
  component: UnsavedChanges,
  args: {
    children: (
      <div className="flex flex-col gap-4">
        <a href="/home" className="underline">
          Home
        </a>
        <CompanyField />
      </div>
    ),
  },
} satisfies Meta<typeof UnsavedChanges>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NothingUnsaved: Story = {
  // Following the link here would take the test's own page away, so only the quiet page is checked.
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Home" })).toBeVisible();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
};

/** Types into the field, then follows the Home link. */
async function leave({ canvas, userEvent }: Parameters<NonNullable<Story["play"]>>[0]) {
  await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), "Lumen Bio");
  await userEvent.click(canvas.getByRole("link", { name: "Home" }));
  return canvas.findByRole("alert");
}

export const Leaving: Story = {
  play: async (context) => {
    const prompt = await leave(context);
    await expect(prompt).toHaveTextContent("You have unsaved changes. Leaving now throws them away.");
    await expect(context.canvas.getByRole("button", { name: "Keep editing" })).toHaveFocus();
    await expect(getRouter().push).not.toHaveBeenCalled();
  },
};

export const LeavingPhone: Story = {
  ...Leaving,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const KeepEditing: Story = {
  play: async (context) => {
    await leave(context);
    await context.userEvent.click(context.canvas.getByRole("button", { name: "Keep editing" }));
    await expect(context.canvas.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(context.canvas.getByRole("textbox", { name: "Company" })).toHaveFocus());
  },
};

export const Discard: Story = {
  play: async (context) => {
    await leave(context);
    await context.userEvent.click(context.canvas.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(getRouter().push).toHaveBeenCalledWith("/home"));
  },
};

export const InADialog: Story = {
  args: {
    children: ({ prompt, back }) => (
      <section aria-label="Add interview" className="flex flex-col gap-4 rounded-card border border-line p-5">
        {prompt}
        <CompanyField />
        <Button variant="secondary" className="self-start" onClick={back}>
          Close
        </Button>
      </section>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Company" }), "Lumen Bio");
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("You have unsaved changes.");
    await expect(canvas.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  },
};
