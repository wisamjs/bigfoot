import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Label, Switch } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { EditableHeading } from "@/features/applications/editable-heading/editable-heading";

/** An edit-in-place heading with a text field, a disabled field, and a labelled switch, beside a button outside it. */
function Harness({ onSave }: { onSave: () => void }) {
  const tracker = useSaveStatus();
  const [on, setOn] = useState(false);
  return (
    <>
      <button type="button">Outside</button>
      <p>Text outside</p>
      <EditableHeading
        title="Heading"
        display={<h1>Heading</h1>}
        editLabel="Edit details"
        statusLabel="Details"
        editing
        onSave={onSave}
        onCancel={() => {}}
        returnFocus={() => {}}
        tracker={tracker}
        errors={{}}
      >
        <label htmlFor="title">Title</label>
        <input id="title" />
        <button type="button" disabled>
          Disabled date
        </button>
        <p>Blank space</p>
        <Label htmlFor="tbd">
          <Switch id="tbd" checked={on} onCheckedChange={setOn} />
          Date TBD
        </Label>
      </EditableHeading>
    </>
  );
}

function open() {
  const onSave = vi.fn();
  const user = userEvent.setup();
  render(<Harness onSave={onSave} />);
  return { user, onSave };
}

describe("EditableHeading's leaving (BIG-320)", () => {
  it("stays open on a tap on a disabled field, a label, or blank space inside it", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.click(screen.getByRole("button", { name: "Disabled date" }));
    await user.click(screen.getByText("Blank space"));
    await user.click(screen.getByText("Title"));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("form", { name: "Edit details" })).toBeInTheDocument();
  });

  it("lets a switch's label flip it without leaving", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.click(screen.getByText("Date TBD"));
    expect(screen.getByRole("switch", { name: "Date TBD" })).toBeChecked();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves once on a press outside, on a button or on text that takes no focus", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(onSave).toHaveBeenCalledOnce();
    // Focus stayed on the page after the blank-space tap, so only the press says it left.
    await user.click(screen.getByText("Blank space"));
    await user.click(screen.getByText("Text outside"));
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("saves on tabbing out of it", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
    expect(onSave).toHaveBeenCalledOnce();
  });
});
