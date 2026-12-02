import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useRef, useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Button, Field, Input } from "@/components/ui";
import { useSaveStatus, type SaveResult } from "@/hooks/use-save-status";
import type { FieldErrors } from "@/lib/validation";
import { EditableHeading } from "@/features/applications/editable-heading/editable-heading";

// The edit-in-place heading the application and interview pages share, around a Title field. The
// page owns what's typed and how it saves; here a story's `save` stands in for the Server Action.

const TITLE = "Engineering Manager, ML Platform";

/** The heading as a page holds it: Edit opens the field, and Save sends what's typed to `save`. */
function Heading({
  title = TITLE,
  editOnOpen = false,
  save,
}: {
  title?: string;
  editOnOpen?: boolean;
  save: (title: string) => Promise<SaveResult>;
}) {
  const tracker = useSaveStatus();
  const [editing, setEditing] = useState(editOnOpen);
  const [saved, setSaved] = useState(title);
  const [typed, setTyped] = useState(title);
  const [errors, setErrors] = useState<FieldErrors>({});
  const editRef = useRef<HTMLButtonElement>(null);

  function onSave() {
    if (!typed.trim()) {
      setErrors({ title: "Enter the title." });
      return;
    }
    void tracker
      .run(() => save(typed.trim()))
      .then((result) => {
        if (!result.ok) return;
        setSaved(typed.trim());
        setEditing(false);
      });
  }

  return (
    <EditableHeading
      title={saved}
      editLabel="Edit details"
      statusLabel="Details"
      editing={editing}
      onSave={onSave}
      onCancel={() => {
        setTyped(saved);
        setErrors({});
        setEditing(false);
      }}
      returnFocus={() => editRef.current?.focus()}
      tracker={tracker}
      errors={errors}
      display={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 min-w-0 type-page-title break-words text-heading">{saved}</h1>
          <Button ref={editRef} variant="tertiary" onClick={() => setEditing(true)}>
            Edit details
          </Button>
        </div>
      }
    >
      <Field id="title" label="Title" error={errors.title}>
        <Input
          id="title"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setErrors({});
          }}
        />
      </Field>
    </EditableHeading>
  );
}

const meta = {
  component: Heading,
  args: { save: fn(async (): Promise<SaveResult> => ({ ok: true })) },
  decorators: [(Story) => <main className="max-w-4xl">{Story()}</main>],
} satisfies Meta<typeof Heading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reading: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    await expect(canvas.queryByRole("form")).not.toBeInTheDocument();
  },
};

export const Editing: Story = {
  args: { editOnOpen: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Title" })).toHaveValue(TITLE);
    // Screen readers still find the page's h1 while the fields are open.
    await expect(canvas.getByRole("heading", { level: 1, name: TITLE })).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Cancel" })).toBeVisible();
  },
};

export const Saved: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const title = canvas.getByRole("textbox", { name: "Title" });
    await userEvent.clear(title);
    await userEvent.type(title, "Director of Engineering{Enter}");
    await waitFor(() => expect(args.save).toHaveBeenCalledWith("Director of Engineering"));
    await expect(await canvas.findByRole("heading", { level: 1, name: "Director of Engineering" })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("button", { name: "Edit details" })).toHaveFocus());
  },
};

export const Saving: Story = {
  args: { editOnOpen: true, save: fn((): Promise<SaveResult> => new Promise(() => {})) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saving…")).toBeVisible();
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
  },
};

export const TitleError: Story = {
  args: { editOnOpen: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.clear(canvas.getByRole("textbox", { name: "Title" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the title.");
    await expect(args.save).not.toHaveBeenCalled();
  },
};

export const SaveFails: Story = {
  args: {
    editOnOpen: true,
    save: fn(async (): Promise<SaveResult> => ({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." })),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
    await expect(canvas.getByRole("button", { name: "Retry, Details" })).toBeVisible();
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
  },
};

export const Cancel: Story = {
  args: { editOnOpen: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Title" }), " (draft){Escape}");
    await expect(canvas.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    await expect(args.save).not.toHaveBeenCalled();
  },
};

export const LongTextPhone: Story = {
  args: {
    editOnOpen: true,
    title: "Senior Engineering Manager, Machine Learning Platform and Developer Experience, Northern Lights Software",
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
