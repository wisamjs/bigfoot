import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Label, Popover, PopoverContent, PopoverTrigger, Switch } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { EditableHeading } from "@/features/applications/editable-heading/editable-heading";

/**
 * An edit-in-place heading with a text field, a disabled field, a labelled switch, and a popover of
 * its own, beside a button outside it and, with `elsewhere`, a popover open elsewhere on the page.
 */
function Harness({ onSave, elsewhere = false }: { onSave: () => void; elsewhere?: boolean }) {
  const tracker = useSaveStatus();
  const [on, setOn] = useState(false);
  return (
    <>
      <button type="button">Outside</button>
      <p>Text outside</p>
      {elsewhere && (
        // Held open, as a tap elsewhere would otherwise close it first.
        <Popover open>
          <PopoverTrigger>Elsewhere</PopoverTrigger>
          <PopoverContent aria-label="Elsewhere">A popover elsewhere</PopoverContent>
        </Popover>
      )}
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
        <Popover>
          <PopoverTrigger>Own popover</PopoverTrigger>
          <PopoverContent aria-label="Own popover">The field popover</PopoverContent>
        </Popover>
      </EditableHeading>
    </>
  );
}

function open({ elsewhere = false } = {}) {
  const onSave = vi.fn();
  const user = userEvent.setup();
  render(<Harness onSave={onSave} elsewhere={elsewhere} />);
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

  it("stays open, saving nothing, on a touch outside that becomes a scroll, and saves on tabbing out after it (BIG-321)", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    // A scroll on a phone: the press is cancelled, with no click.
    fireEvent.pointerDown(screen.getByText("Text outside"));
    fireEvent.pointerCancel(screen.getByText("Text outside"));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("form", { name: "Edit details" })).toBeInTheDocument();
    await user.tab({ shift: true });
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("saves on tabbing out after a save turned away by a problem (BIG-321)", async () => {
    const { user, onSave } = open();
    // A problem puts focus back on its field, and the form stays open.
    onSave.mockImplementation(() => screen.getByRole("textbox", { name: "Title" }).focus());
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.click(screen.getByText("Text outside"));
    expect(onSave).toHaveBeenCalledOnce();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("only closes a popover one of its fields opened on a tap outside it (BIG-321)", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("button", { name: "Own popover" }));
    expect(screen.getByText("The field popover")).toBeInTheDocument();
    await user.click(screen.getByText("Text outside"));
    expect(screen.queryByText("The field popover")).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("form", { name: "Edit details" })).toBeInTheDocument();
  });

  it("saves on a tap outside while a popover opened elsewhere on the page is open (BIG-321)", async () => {
    const { user, onSave } = open({ elsewhere: true });
    expect(screen.getByText("A popover elsewhere")).toBeInTheDocument();
    await user.click(screen.getByRole("textbox", { name: "Title" }));
    await user.click(screen.getByText("Text outside"));
    expect(screen.getByText("A popover elsewhere")).toBeInTheDocument();
    expect(onSave).toHaveBeenCalledOnce();
  });
});
