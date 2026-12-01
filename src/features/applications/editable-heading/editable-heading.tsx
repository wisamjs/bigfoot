"use client";

import { useEffect, useRef, type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button, SaveStatus } from "@/components/ui";
import type { SaveTracker } from "@/hooks/use-save-status";
import { summarize, type FieldErrors } from "@/lib/validation";

/**
 * The popovers the form's own fields have open (a date picker's calendar, a Select's list), which
 * render at the end of the page. An open trigger names its popover with `aria-controls`.
 */
function openPopovers(form: HTMLElement) {
  return [...form.querySelectorAll('[aria-expanded="true"][aria-controls]')].flatMap((trigger) => {
    const popover = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
    return popover ? [popover] : [];
  });
}

/**
 * True when `next` still belongs to the form: one of its own fields or buttons, or a popover one of
 * them opened, which renders outside the form but is part of the edit.
 */
function staysInForm(form: HTMLElement, next: EventTarget | null) {
  if (!(next instanceof Node)) return false;
  return form.contains(next) || openPopovers(form).some((popover) => popover.contains(next));
}

/**
 * A page heading whose details are edited in place: `display` (the heading and its buttons) while
 * it is shown, or, while `editing`, the fields passed as `children` with Save and Cancel. The
 * caller's buttons start the edit; Enter, Save, or leaving the form saves (`onSave`); Escape and
 * Cancel put back what was saved (`onCancel`). Leaving is a tap outside the form, once it lands, or
 * focus moving to something outside it, as Tab does; a scroll that starts outside isn't (BIG-321).
 * A tap inside it that lands on no field (a label, a disabled field, blank space) drops focus to the
 * page, but isn't leaving (BIG-320). Nor is moving into a popover one of its fields opened, such as
 * a date picker's calendar, or a press outside one, which only closes it; Escape there only closes
 * the popover too. A popover opened from elsewhere on the page doesn't count. When editing
 * ends, `returnFocus` puts focus back on the button that started it. The caller owns the values,
 * their checks and the save itself.
 */
export function EditableHeading({
  title,
  display,
  editLabel,
  statusLabel,
  editing,
  onSave,
  onCancel,
  returnFocus,
  tracker,
  errors,
  children,
}: {
  /** The page's h1, which screen readers still find while the fields are open. */
  title: string;
  /** What shows while not editing: the h1, the details under it and the buttons. */
  display: ReactNode;
  /** The form's accessible name, such as "Edit details". */
  editLabel: string;
  /** What the save status is for, such as "Category, title and date". */
  statusLabel: string;
  editing: boolean;
  onSave: () => void;
  onCancel: () => void;
  returnFocus: () => void;
  tracker: SaveTracker;
  errors: FieldErrors;
  children: ReactNode;
}) {
  const wasEditingRef = useRef(editing);
  const formRef = useRef<HTMLFormElement>(null);
  const onSaveRef = useRef(onSave);
  // Fields clear their own error as they're changed, leaving the key behind.
  const summary = summarize(errors);

  useEffect(() => {
    if (wasEditingRef.current && !editing) returnFocus();
    wasEditingRef.current = editing;
    onSaveRef.current = onSave;
  });

  // A press that started outside the form, from its pointerdown until its click or, for a scroll on
  // a phone, its pointercancel. The click decides whether it left; the blur the press brings doesn't.
  const pressOutsideRef = useRef(false);

  // A tap outside the form leaves it once it lands (its click), even on something that takes no
  // focus, so no blur says so. A press that only closes a popover a field opened isn't leaving, and
  // nor is a scroll, which ends in pointercancel with no click (BIG-321).
  useEffect(() => {
    if (!editing) return;
    const press = (e: PointerEvent) => {
      const form = formRef.current;
      pressOutsideRef.current = form !== null && !staysInForm(form, e.target) && openPopovers(form).length === 0;
    };
    const cancel = () => {
      pressOutsideRef.current = false;
    };
    const click = () => {
      if (!pressOutsideRef.current) return;
      pressOutsideRef.current = false;
      onSaveRef.current();
    };
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointercancel", cancel, true);
    document.addEventListener("click", click, true);
    return () => {
      pressOutsideRef.current = false;
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointercancel", cancel, true);
      document.removeEventListener("click", click, true);
    };
  }, [editing]);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave();
  }

  function blur(e: FocusEvent<HTMLFormElement>) {
    // Focus going nowhere is a tap on no field, or the window losing focus: not leaving. A press
    // outside the form saves once it lands, above.
    if (e.relatedTarget === null || pressOutsideRef.current || staysInForm(e.currentTarget, e.relatedTarget)) return;
    onSave();
  }

  function keyDown(e: KeyboardEvent<HTMLFormElement>) {
    // A popover's own keys reach here through React's tree: they work the popover, not the edit.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
    }
  }

  /**
   * Enter on a closed Select saves, as it does in a text field, rather than opening its list: caught
   * on the way down, before the Select's own handler, which then stands aside. Space and the arrow
   * keys still open it.
   */
  function enterSaves(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter" || !(e.target instanceof Element) || !e.target.matches('[data-slot="select-trigger"]')) return;
    e.preventDefault();
    onSave();
  }

  if (!editing) return display;

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a form only relays its fields' events here: Escape, Enter on a Select, and focus leaving the fields.
    <form
      ref={formRef}
      onSubmit={submit}
      onBlur={blur}
      onKeyDown={keyDown}
      onKeyDownCapture={enterSaves}
      noValidate
      aria-label={editLabel}
      className="flex flex-col gap-4"
    >
      <h1 className="sr-only">{title}</h1>
      {children}
      {summary && (
        <p role="alert" className="m-0 text-sm text-fg-danger">
          {summary}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm">
          Save
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <SaveStatus status={tracker.status} label={statusLabel} onRetry={tracker.retry} />
      </div>
    </form>
  );
}
