"use client";

import { ExternalLink as ExternalLinkIcon, Eye, EyeOff } from "lucide-react";
import { useId, useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes, type ReactNode } from "react";
import {
  Button,
  DatePicker,
  ExternalLink,
  Field,
  invalidProps,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui";
import { PLACEHOLDERS } from "@/features/applications/placeholders/placeholders";
import {
  APPLICATION_MAX_LENGTHS,
  isPosting,
  LOCATION_OPTIONS,
  LOCATIONS,
  OFFICE_DAYS,
  SOURCE_OPTIONS,
  SOURCES,
  type Application,
  type Posting,
} from "@/lib/applications";
import { applicationErrors, isValid, summarize, type FieldErrors } from "@/lib/validation";

export const DETAIL_FIELDS = [
  "company",
  "title",
  "applied_on",
  "source",
  "closed_on",
  "outcome_note",
  "location",
  "office_days",
  "salary",
  "posting_url",
] as const;
/** The details only a Closed application has, which Add application never sends. */
export const DONE_FIELDS: ReadonlySet<DetailField> = new Set(["closed_on", "outcome_note"]);
export type DetailField = (typeof DETAIL_FIELDS)[number];
/** Each detail as the form holds it: text, with "" for none (office days as "1" to "4"). */
export type DetailValues = Record<DetailField, string>;

/** A detail as the API takes it: trimmed text, office days as a number, and null for none. */
export function apiValue(name: DetailField, value: string): string | number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return name === "office_days" ? Number(trimmed) : trimmed;
}

/**
 * What the details form being filled in holds: each detail as typed, the errors beside them, and
 * the error announced for the whole form. Shared by Add application and the application page's details.
 */
export function useDetails(initial: DetailValues) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // What's wrong before anything is sent; errors from the save itself show in SaveStatus.
  const [invalid, setInvalid] = useState<string | null>(null);

  function set(name: DetailField, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  /**
   * Checks `fields` with the API's rules. When something needs fixing, shows each error beside
   * its field, announces the first and focuses that field, and returns false.
   */
  function check(fields: Record<string, unknown>, { creating }: { creating: boolean }) {
    const errors = applicationErrors(fields, { creating });
    setFieldErrors(errors);
    if (isValid(errors)) {
      setInvalid(null);
      return true;
    }
    setInvalid(summarize(errors));
    const first = DETAIL_FIELDS.find((name) => errors[name]);
    if (first) document.getElementById(`${id}-${first}`)?.focus();
    return false;
  }

  /**
   * For a form that saves each detail as it's left: leaves the other fields and the focus alone,
   * because the job seeker is already on their way to another field.
   */
  function checkField(name: DetailField, value: unknown, other: string | null = null) {
    const problem = applicationErrors({ [name]: value }, { creating: false })[name] ?? other ?? undefined;
    setFieldErrors((prev) => ({ ...prev, [name]: problem }));
    setInvalid(problem ?? null);
    return !problem;
  }

  /** Replaces details that changed elsewhere (another tab's save) with their saved values. */
  function adopt(changes: Partial<DetailValues>) {
    setValues((prev) => ({ ...prev, ...changes }));
  }

  return {
    id,
    values,
    set,
    fieldErrors,
    setFieldErrors,
    invalid,
    check,
    checkField,
    adopt,
  };
}

export type Details = ReturnType<typeof useDetails>;

/**
 * Without `identity`, Company and Title are left out. With `onCommit`, each detail reports when it's
 * left (the date and location, when picked), for a form that saves them one by one.
 */
export function DetailsFields({
  details,
  app,
  identity = true,
  salary = false,
  onCommit,
  status,
}: {
  details: Details;
  app?: Application | Posting;
  onCommit?: (name: DetailField, value: string) => void;
  status?: (name: DetailField) => ReactNode;
  /** Whether Company and Title are fields here. */
  identity?: boolean;
  /** Whether the salary is a field here, as on the application page. */
  salary?: boolean;
}) {
  const { id, values, set, fieldErrors } = details;
  const input = (name: TypedDetail) => typedInputProps(details, name, onCommit);
  const field = (name: DetailField) => fieldProps(details, name, status);

  return (
    <div className="flex flex-col gap-4">
      {identity && <IdentityFields details={details} onCommit={onCommit} status={status} />}
      <WhenFields details={details} app={app} onCommit={onCommit} field={field} />
      <Field label="Location" {...field("location")}>
        <ToggleGroup
          type="single"
          id={`${id}-location`}
          aria-labelledby={`${id}-location-label`}
          value={values.location}
          onValueChange={(value) => {
            set("location", value);
            // Days in office only go with Hybrid; the API clears them too.
            if (value !== "hybrid") set("office_days", "");
            onCommit?.("location", value);
          }}
          {...invalidProps(`${id}-location-error`, fieldErrors.location)}
        >
          {LOCATIONS.map((location) => (
            <ToggleGroupItem key={location} value={location}>
              {LOCATION_OPTIONS[location].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      {values.location === "hybrid" && (
        <Field label="Days in office" {...field("office_days")}>
          <ToggleGroup
            type="single"
            id={`${id}-office_days`}
            aria-labelledby={`${id}-office_days-label`}
            value={values.office_days}
            onValueChange={(value) => {
              set("office_days", value);
              onCommit?.("office_days", value);
            }}
            {...invalidProps(`${id}-office_days-error`, fieldErrors.office_days)}
          >
            {OFFICE_DAYS.map((days) => (
              <ToggleGroupItem key={days} value={String(days)} aria-label={`${days} ${days === 1 ? "day" : "days"} a week`}>
                {days}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
      )}
      {salary && (
        <Field label="Salary" {...field("salary")}>
          <SalaryInput {...input("salary")} hintId={`${id}-salary-hint`} />
        </Field>
      )}
      <Field label="Posting link" {...field("posting_url")}>
        <div className="flex items-center gap-1">
          <Input type="url" {...input("posting_url")} />
          {app && (
            <ExternalLink
              href={app.posting_url}
              aria-label={`Open the ${app.company} posting in a new tab`}
              className="shrink-0 rounded-control p-2.5 text-body transition-colors hover:bg-card hover:text-heading"
            >
              <ExternalLinkIcon className="size-4" aria-hidden />
            </ExternalLink>
          )}
        </div>
      </Field>
    </div>
  );
}

/** The details typed into a plain text input. */
type TypedDetail = "company" | "title" | "salary" | "posting_url";

/** The props of one typed detail's input. */
function typedInputProps(details: Details, name: TypedDetail, onCommit?: (name: DetailField, value: string) => void) {
  const { id, values, set, fieldErrors } = details;
  return {
    id: `${id}-${name}`,
    value: values[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set(name, e.target.value),
    onBlur: onCommit && ((e: FocusEvent<HTMLInputElement>) => onCommit(name, e.target.value)),
    maxLength: APPLICATION_MAX_LENGTHS[name],
    placeholder: PLACEHOLDERS[name],
    ...invalidProps(`${id}-${name}-error`, fieldErrors[name]),
  };
}

/** The props of one detail's Field, matching `typedInputProps(name)`. */
function fieldProps(details: Details, name: DetailField, status?: (name: DetailField) => ReactNode) {
  return {
    id: `${details.id}-${name}`,
    error: details.fieldErrors[name],
    status: status?.(name),
  };
}

/**
 * Company and Title: the details that name an application, and the first two of `DetailsFields`,
 * where both are required. Add application asks for them or a posting link, so there
 * they aren't (`required={false}`).
 */
export function IdentityFields({
  details,
  onCommit,
  status,
  required = true,
}: {
  details: Details;
  onCommit?: (name: DetailField, value: string) => void;
  status?: (name: DetailField) => ReactNode;
  required?: boolean;
}) {
  return (
    <>
      <Field label="Company" required={required} {...fieldProps(details, "company", status)}>
        <Input type="text" required={required} {...typedInputProps(details, "company", onCommit)} />
      </Field>
      <Field label="Title" required={required} {...fieldProps(details, "title", status)}>
        <Input type="text" required={required} {...typedInputProps(details, "title", onCommit)} />
      </Field>
    </>
  );
}

/**
 * The salary as a field that keeps it masked, as dots, until Show is pressed: safe to edit on a
 * shared screen. Password managers are told to leave it alone; it is no password.
 */
function SalaryInput({ hintId, ...props }: InputHTMLAttributes<HTMLInputElement> & { hintId: string }) {
  const [shown, setShown] = useState(false);
  const describedBy = [props["aria-describedby"], hintId].filter(Boolean).join(" ");
  return (
    <>
      <div className="flex items-center gap-2">
        <Input
          {...props}
          type={shown ? "text" : "password"}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
          aria-describedby={describedBy}
        />
        <Button variant="secondary" className="shrink-0" onClick={() => setShown(!shown)}>
          {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {shown ? "Hide" : "Show"}
          <span className="sr-only"> salary</span>
        </Button>
      </div>
      <p id={hintId} className="m-0 mt-1.5 type-meta text-body">
        Stays hidden while you edit, so it’s safe on a shared screen.
      </p>
    </>
  );
}

/** The error announced for the whole form, under its fields, when anything needs fixing. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="m-0 text-sm text-fg-danger">
      {message}
    </p>
  );
}

/** Source (GLOSSARY.md): how the job seeker came to apply. Picking one commits it. */
export function SourceField({
  details,
  onCommit,
  status,
}: {
  details: Details;
  onCommit?: (name: DetailField, value: string) => void;
  status?: ReactNode;
}) {
  const { id, values, set, fieldErrors } = details;
  return (
    <Field id={`${id}-source`} label="Source" error={fieldErrors.source} status={status}>
      <Select
        value={values.source}
        onValueChange={(value) => {
          set("source", value);
          onCommit?.("source", value);
        }}
      >
        <SelectTrigger id={`${id}-source`} className="w-full" {...invalidProps(`${id}-source-error`, fieldErrors.source)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SOURCES.map((source) => (
            <SelectItem key={source} value={source}>
              {SOURCE_OPTIONS[source].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/**
 * When it was applied for (none for a posting) and, once Closed, when it ended and the
 * outcome note.
 */
function WhenFields({
  details,
  app,
  onCommit,
  field,
}: {
  details: Details;
  app?: Application | Posting;
  onCommit?: (name: DetailField, value: string) => void;
  field: (name: DetailField) => { id: string; error: string | undefined; status: ReactNode };
}) {
  const { id, values, set, fieldErrors } = details;
  return (
    <>
      {!(app && isPosting(app)) && (
        <Field label="Applied" required {...field("applied_on")}>
          <DatePicker
            id={`${id}-applied_on`}
            label="Applied"
            value={values.applied_on}
            onChange={(value) => {
              set("applied_on", value);
              onCommit?.("applied_on", value);
            }}
            {...invalidProps(`${id}-applied_on-error`, fieldErrors.applied_on)}
          />
        </Field>
      )}
      {!(app && isPosting(app)) && <SourceField details={details} onCommit={onCommit} status={field("source").status} />}
      {app && !isPosting(app) && app.status === "closed" && (
        <>
          <Field label="Closed date" {...field("closed_on")}>
            <DatePicker
              id={`${id}-closed_on`}
              label="Closed date"
              value={values.closed_on}
              clearable
              placeholder="Not added"
              onChange={(value) => {
                set("closed_on", value);
                onCommit?.("closed_on", value);
              }}
              {...invalidProps(`${id}-closed_on-error`, fieldErrors.closed_on)}
            />
          </Field>
          <Field label="Outcome note" {...field("outcome_note")}>
            <Textarea
              id={`${id}-outcome_note`}
              value={values.outcome_note}
              rows={2}
              maxLength={APPLICATION_MAX_LENGTHS.outcome_note}
              placeholder={PLACEHOLDERS.outcome_note}
              onChange={(e) => set("outcome_note", e.target.value)}
              onBlur={onCommit && ((e) => onCommit("outcome_note", e.target.value))}
              {...invalidProps(`${id}-outcome_note-error`, fieldErrors.outcome_note)}
              className="max-h-60"
            />
          </Field>
        </>
      )}
    </>
  );
}
