import type { ReactNode } from "react";
import { FieldError } from "@/components/ui/field/field-error";
import { Label } from "@/components/ui/label/label";
import { cn } from "cn";

/**
 * The red * after a required field's label. Hidden from screen readers, which hear "required"
 * from the control's own `required` attribute instead.
 */
export function RequiredMark() {
  return (
    <span aria-hidden className="ml-0.5 text-fg-danger">
      *
    </span>
  );
}

/**
 * "* Required", once per form, above its fields: what the red * after a label means. Hidden
 * from screen readers, like the marks it explains.
 */
export function RequiredNote({ className }: { className?: string }) {
  return (
    <p aria-hidden className={cn("m-0 text-xs text-body", className)}>
      <span className="text-fg-danger">*</span> Required
    </p>
  );
}

/**
 * A labelled form field: the label, the control passed as `children`, and the field's error
 * under it. The control takes `id`, and `invalidProps(`${id}-error`, error)` so the error is read
 * with the label. A `required` field shows a RequiredMark; the control still needs `required`.
 * A field that saves itself passes its SaveStatus as `status`, shown at the end of the label's line.
 * The label's id is `${id}-label`, for a control a label can't name, such as a ToggleGroup.
 * A `hint` shows under the control, as `${id}-hint`, until there's an error, which takes its place
 * with an alert icon; the control takes `hintedProps(id, error)` instead of `invalidProps`.
 */
export function Field({
  id,
  label,
  required = false,
  error,
  hint,
  status,
  className,
  children,
}: {
  /** The control's id; the error's is `${id}-error`. */
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string;
  /** Under the control, while it has no error: what to put in it. */
  hint?: ReactNode;
  /** Beside the label, for a field that saves itself. */
  status?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      {/* The mark sits beside the label, not in it, so the label's text is only its name. */}
      {status ? (
        <div className="mb-2 flex min-h-5 flex-wrap items-center justify-between gap-x-2 text-sm font-medium text-heading">
          <span>
            <Label id={`${id}-label`} htmlFor={id} className="inline">
              {label}
            </Label>
            {required && <RequiredMark />}
          </span>
          {status}
        </div>
      ) : (
        <div className="mb-2 text-sm font-medium text-heading">
          <Label id={`${id}-label`} htmlFor={id} className="inline">
            {label}
          </Label>
          {required && <RequiredMark />}
        </div>
      )}
      {children}
      {hint !== undefined && !error && (
        <p id={`${id}-hint`} className="m-0 mt-1.5 type-meta text-body">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} error={error} icon={hint !== undefined} />
    </div>
  );
}

/**
 * The label of a group of controls that a <label> can't name, such as a fieldset of date and time,
 * or a ToggleGroup: Field's label look, on a span whose `id` the group's `aria-labelledby` names.
 */
export function GroupLabel({ id, required = false, children }: { id: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="mb-2 text-sm font-medium text-heading">
      <span id={id}>{children}</span>
      {required && <RequiredMark />}
    </div>
  );
}
