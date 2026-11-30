import { CircleAlert } from "lucide-react";

/**
 * A field's own error, under it; the field names it with aria-describedby (see `invalidProps`). With
 * `icon`, an alert icon leads it: for an error that takes a hint's place, so it reads as a change.
 */
export function FieldError({ id, error, icon = false }: { id: string; error: string | undefined; icon?: boolean }) {
  if (!error) return null;
  return (
    <p id={id} className="m-0 mt-1 flex items-start gap-1.5 text-sm text-fg-danger">
      {icon && <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <span>{error}</span>
    </p>
  );
}

/** Props that tie a field to its FieldError, so screen readers read the error with the label. */
export function invalidProps(errorId: string, error: string | undefined) {
  return error ? { "aria-invalid": true, "aria-describedby": errorId } : {};
}

/**
 * `invalidProps` for the control of a Field with a hint (`id` being the Field's): it is described by
 * its error when it has one, which hides the hint, and by the hint otherwise.
 */
export function hintedProps(id: string, error: string | undefined) {
  return error ? invalidProps(`${id}-error`, error) : { "aria-describedby": `${id}-hint` };
}
