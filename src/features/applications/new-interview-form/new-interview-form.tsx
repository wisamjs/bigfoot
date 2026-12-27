"use client";

import { Link, useAppRouter } from "@/components/shared";
import { useId, useState, type FormEvent } from "react";
import type { ActionResult } from "@/app/applications/actions";
import {
  Button,
  Checkbox,
  DateTimePicker,
  type DateAndTime,
  Field,
  GroupLabel,
  RequiredNote,
  FieldError,
  invalidProps,
  Input,
  Label,
  RichTextEditor,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";
import { FormAlert } from "@/features/applications/details-fields/details-fields";
import { fromLocalInput } from "@/features/applications/local-datetime/local-datetime";
import {
  ParticipantsField,
  participantInputs,
  participantsProblem,
  type ParticipantDraft,
} from "@/features/applications/participants-field/participants-field";
import { PLACEHOLDERS } from "@/features/applications/placeholders/placeholders";
import { ADD_APPLICATION_HREF, applicationHref } from "@/lib/routes";
import { UnsavedChanges, useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import {
  applicationParticipants,
  CANCELLED,
  CANCELLED_HINT,
  categoryLabel,
  INTERVIEW_CATEGORIES,
  INTERVIEW_TITLE_MAX_LENGTH,
  titleForCategory,
  type Application,
  type InterviewCategory,
  type ParticipantInput,
} from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";
import { interviewErrors, isValid, participantsError, summarize, type FieldErrors } from "@/lib/validation";
import { useAppActions } from "@/features/shell";

/** Each field's control id, after the form's own id, in the order focus looks for an error. */
const CONTROLS = {
  application: "application",
  category: "category",
  title: "title",
  date: "at",
  time: "at-time",
  unscheduled: "unscheduled",
  cancelled: "cancelled",
  participants: "participants",
  how_it_went: "how-it-went",
} as const;
type Control = keyof typeof CONTROLS;

/** Where the category starts: the first conversation in most hiring processes. */
const FIRST_CATEGORY: InterviewCategory = "recruiter";

/**
 * Either the application the interview is for, as when an application page's Add interview opens
 * this page, so nothing asks which; or the applications to choose it from.
 */
type ForWhich = { application: Application; applications?: never } | { applications: Application[]; application?: never };

/**
 * The title fills in from the category until the job seeker edits it. Date TBD (Unscheduled,
 * docs/adr/0009) isn't offered for a Closed application unless the interview is Cancelled
 * (docs/adr/0014), and no time is assumed.
 */
export function NewInterviewForm(props: ForWhich) {
  if (props.applications?.length === 0) return <NoApplications />;
  return (
    <UnsavedChanges>
      <NewInterviewFields {...props} />
    </UnsavedChanges>
  );
}

/** An interview belongs to an application, so with none, the way to add one. */
function NoApplications() {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="m-0 text-sm text-body">
        An interview belongs to an application. Add the application for the role you’re interviewing for first.
      </p>
      <Button asChild size="sm">
        <Link href={ADD_APPLICATION_HREF}>Add application</Link>
      </Button>
    </div>
  );
}

function NewInterviewFields({ application: fixed, applications }: ForWhich) {
  const { createInterviewAction } = useAppActions();
  const id = useId();
  const router = useAppRouter();
  const tracker = useSaveStatus();
  // Chosen in the Application field, when the form has one.
  const [chosen, setChosen] = useState<Application>();
  const application = fixed ?? chosen;
  const [category, setCategory] = useState<InterviewCategory>(FIRST_CATEGORY);
  const [title, setTitle] = useState(() => categoryLabel(FIRST_CATEGORY));
  const [at, setAt] = useState<DateAndTime>({ date: "", time: "" });
  const [dateTbd, setDateTbd] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [howItWent, setHowItWent] = useState("");
  // One blank row to start, keyed the same on the server and in the browser.
  const [participants, setParticipants] = useState<ParticipantDraft[]>([{ key: "first", role: "", name: "" }]);
  // The row a participants problem is about, to mark it.
  const [participantsKey, setParticipantsKey] = useState<string | undefined>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Control>>({});
  // What's wrong before anything is sent; errors from the save itself show in SaveStatus.
  const [invalid, setInvalid] = useState<string | null>(null);
  // Once it's added, the page is on its way back to Home: nothing is lost by leaving.
  const [added, setAdded] = useState(false);
  // The first control changed from where the form started.
  const changed = (
    [
      ["application", chosen !== undefined],
      ["category", category !== FIRST_CATEGORY],
      ["title", title !== categoryLabel(category)],
      ["date", at.date !== ""],
      ["time", at.time !== ""],
      ["unscheduled", dateTbd],
      ["cancelled", cancelled],
      ["participants", participantInputs(participants).inputs.length > 0 || participants.length !== 1],
      ["how_it_went", howItWent !== ""],
    ] as const
  ).find(([, differs]) => differs)?.[0];
  useUnsavedChanges(!added && changed !== undefined, () => {
    if (changed) focusControl(changed);
  });

  // Date TBD is for an interview still ahead or Cancelled: a Closed application's others took place, with a date.
  const canBeUnscheduled = offersDateTbd(application, cancelled);
  const unscheduled = dateTbd && canBeUnscheduled;

  /** Focus on a control; for participants, the row with the problem, or else the first row or Add someone. */
  function focusControl(name: Control, rowKey?: string) {
    if (name === "participants") {
      const key = rowKey ?? participants[0]?.key;
      (document.getElementById(`${id}-participants-${key}-role`) ?? document.getElementById(`${id}-participants-add`))?.focus();
      return;
    }
    document.getElementById(`${id}-${CONTROLS[name]}`)?.focus();
  }

  function clear(...names: Control[]) {
    setFieldErrors((prev) => ({ ...prev, ...Object.fromEntries(names.map((name) => [name, undefined])) }));
  }

  /** What's missing or wrong, each keyed by the control it belongs beside. */
  function check(
    fields: {
      category: InterviewCategory;
      title: string;
      at: string | null;
      noDate?: boolean;
      cancelled: boolean;
      how_it_went: string | null;
      participants: ParticipantInput[];
    },
    keys: string[],
  ): FieldErrors<Control> {
    const errors: FieldErrors<Control> = {};
    if (!application) errors.application = "Choose the application this interview belongs to.";
    // A Closed application's new interview took place already, a date in the past, unless it was Cancelled.
    const api = interviewErrors(fields, {
      creating: true,
      noDateChoice: canBeUnscheduled ? DATE_TBD : null,
      latest: canBeUnscheduled ? undefined : new Date(),
    });
    if (api.category) errors.category = api.category;
    if (api.title) errors.title = api.title;
    if (!unscheduled) Object.assign(errors, dateErrors(at, api.at));
    const people = participantsProblem(participantsError(fields.participants), keys);
    setParticipantsKey(people?.key);
    if (people) errors.participants = people.message;
    if (api.how_it_went) errors.how_it_went = api.how_it_went;
    return errors;
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // The submit button is only aria-disabled while saving, so it keeps focus; refuse a second submit here.
    if (tracker.saving) return;
    const { inputs, keys } = participantInputs(participants);
    const fields = {
      category,
      title: title.trim(),
      ...whenOf(at, unscheduled),
      cancelled,
      how_it_went: howItWent.trim() || null,
      participants: inputs,
    };
    const errors = check(fields, keys);
    setFieldErrors(errors);
    // No application is one of the errors; checked again here only to tell TypeScript it's chosen.
    if (!application || !isValid(errors)) {
      // Each error beside its field, the first announced, and focus on that field.
      setInvalid(summarize(errors));
      const first = (Object.keys(CONTROLS) as Control[]).find((name) => errors[name]);
      if (first) focusControl(first, participantsProblem(participantsError(inputs), keys)?.key);
      return;
    }
    setInvalid(null);
    void tracker
      .run(() => createInterviewAction(application.id, fields))
      .then((result: ActionResult) => {
        if (!result.ok) {
          const { at: atError, ...rest } = result.fieldErrors ?? {};
          setFieldErrors({ ...rest, ...(atError ? { date: atError } : {}) });
        } else {
          setAdded(true);
          // Back where it was opened from: the application's page, or Home.
          router.push(fixed ? applicationHref(fixed.id) : "/home");
        }
      });
  }

  return (
    // noValidate: every problem shows at once, beside its field, in Bigfoot's words.
    <form onSubmit={submit} noValidate aria-label="New interview" className="flex flex-col gap-4">
      <RequiredNote />
      {applications && (
        <ApplicationField
          id={`${id}-application`}
          applications={applications}
          value={chosen}
          error={fieldErrors.application}
          onChange={(value) => {
            setChosen(value);
            // People picked from the other application aren't this one's: they stay, as someone new.
            setParticipants((prev) => prev.map(({ key, role, name }) => ({ key, role, name })));
            clear("application");
          }}
        />
      )}
      <Field id={`${id}-category`} label="Category" required error={fieldErrors.category}>
        <Select
          value={category}
          required
          onValueChange={(value) => {
            const next = value as InterviewCategory;
            setCategory(next);
            setTitle((prev) => titleForCategory(prev, category, next));
            clear("category");
          }}
        >
          <SelectTrigger id={`${id}-category`} {...invalidProps(`${id}-category-error`, fieldErrors.category)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INTERVIEW_CATEGORIES.map((value) => (
              <SelectItem key={value} value={value}>
                {categoryLabel(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field id={`${id}-title`} label="Title" required error={fieldErrors.title}>
        <Input
          id={`${id}-title`}
          value={title}
          required
          maxLength={INTERVIEW_TITLE_MAX_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            setTitle(e.target.value);
            clear("title");
          }}
          {...invalidProps(`${id}-title-error`, fieldErrors.title)}
        />
      </Field>
      <DateOrTbdField
        id={id}
        unscheduled={unscheduled}
        canBeUnscheduled={canBeUnscheduled}
        errors={{ date: fieldErrors.date, time: fieldErrors.time }}
        onDate={(next) => {
          setAt(next);
          clear("date", "time");
        }}
        onUnscheduled={(checked) => {
          setDateTbd(checked);
          setAt({ date: "", time: "" });
          clear("date", "time");
        }}
      />
      <CancelledField
        id={`${id}-cancelled`}
        checked={cancelled}
        onChange={(checked) => {
          setCancelled(checked);
          // Cleared on a Closed application, the interview took place, so Date TBD goes: it needs its date.
          if (!checked && !offersDateTbd(application, false)) setDateTbd(false);
          clear("date", "time");
        }}
      />
      <ParticipantsField
        id={`${id}-participants`}
        value={participants}
        onChange={(next) => {
          setParticipants(next);
          setParticipantsKey(undefined);
          clear("participants");
        }}
        known={knownPeople(application)}
        problem={fieldErrors.participants ? { message: fieldErrors.participants, key: participantsKey } : undefined}
      />
      <Field id={`${id}-how-it-went`} label="How it went" error={fieldErrors.how_it_went}>
        <RichTextEditor
          id={`${id}-how-it-went`}
          value={howItWent}
          onChange={(markdown) => {
            setHowItWent(markdown);
            clear("how_it_went");
          }}
          placeholder={PLACEHOLDERS.how_it_went}
          labelledBy={`${id}-how-it-went-label`}
          errorId={`${id}-how-it-went-error`}
          error={fieldErrors.how_it_went}
        />
      </Field>
      <FormAlert message={invalid} />
      <AddFormActions tracker={tracker} label="New interview" submitText="Add interview" />
    </form>
  );
}

/** Whether Date TBD is offered: not for a Closed application's interview that took place, which has a date. */
function offersDateTbd(application: Application | undefined, cancelled: boolean): boolean {
  return cancelled || application?.status !== "closed";
}

/** The people already met in the application's interviews, offered to pick from; none before one is chosen. */
function knownPeople(application: Application | undefined) {
  return application ? applicationParticipants(application) : [];
}

/** Which application the interview is for: Active ones first, then Closed ones under their own heading. */
function ApplicationField({
  id,
  applications,
  value,
  error,
  onChange,
}: {
  id: string;
  applications: Application[];
  value: Application | undefined;
  error: string | undefined;
  onChange: (value: Application | undefined) => void;
}) {
  const byCompany = applications.toSorted((a, b) => a.company.localeCompare(b.company, "en-CA"));
  const active = byCompany.filter((app) => app.status === "active");
  const closed = byCompany.filter((app) => app.status !== "active");
  /** One application as a choice: its company, and its role to tell two at one company apart. */
  const option = (app: Application) => (
    <SelectItem key={app.id} value={app.id}>
      {app.company} · {app.title}
    </SelectItem>
  );
  return (
    <Field id={id} label="Application" required error={error}>
      <Select value={value?.id ?? ""} required onValueChange={(next) => onChange(applications.find((app) => app.id === next))}>
        <SelectTrigger id={id} {...invalidProps(`${id}-error`, error)}>
          <SelectValue placeholder="Choose an application" />
        </SelectTrigger>
        <SelectContent>
          {closed.length > 0 ? (
            <>
              <SelectGroup>
                <SelectLabel>Active</SelectLabel>
                {active.map(option)}
              </SelectGroup>
              <SelectGroup>
                <SelectLabel>Closed</SelectLabel>
                {closed.map(option)}
              </SelectGroup>
            </>
          ) : (
            active.map(option)
          )}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** `at` and `noDate` as the form sends them: the date and time, or Date TBD's null. */
function whenOf(at: DateAndTime, unscheduled: boolean): { at: string | null; noDate?: true } {
  if (unscheduled) return { at: null, noDate: true };
  return { at: at.date && at.time ? fromLocalInput(`${at.date}T${at.time}`) : null };
}

/**
 * The date and time's problems, beside the part to fix: no date asks for a date and time or Date
 * TBD (`problem`, from interviewErrors); a date without a time asks for the time, as no time is
 * assumed. The time field stays disabled until there's a date.
 */
function dateErrors(at: DateAndTime, problem: string | undefined): FieldErrors<"date" | "time"> {
  if (!at.date) return { date: problem };
  if (!at.time) return { time: "Enter the time." };
  return problem ? { date: problem } : {};
}

/**
 * The date and time are two controls under one label, so a fieldset. Ticking Date TBD clears and
 * disables them, as the picker mounts again empty.
 */
function DateOrTbdField({
  id,
  unscheduled,
  canBeUnscheduled,
  errors,
  onDate,
  onUnscheduled,
}: {
  id: string;
  unscheduled: boolean;
  canBeUnscheduled: boolean;
  errors: { date?: string; time?: string };
  onDate: (next: DateAndTime) => void;
  onUnscheduled: (checked: boolean) => void;
}) {
  const error = errors.date ?? errors.time;
  return (
    <fieldset aria-labelledby={`${id}-at-label`} className="m-0 min-w-0 border-0 p-0">
      <GroupLabel id={`${id}-at-label`} required>
        Date and time
      </GroupLabel>
      <DateTimePicker
        key={unscheduled ? "tbd" : "dated"}
        id={`${id}-at`}
        dateLabel="Date"
        timeLabel="Time"
        value=""
        disabled={unscheduled}
        onChange={onDate}
        invalid={{ date: Boolean(errors.date), time: Boolean(errors.time) }}
        aria-describedby={`${id}-at-error`}
      />
      {canBeUnscheduled && (
        <Label
          htmlFor={`${id}-unscheduled`}
          className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-heading"
        >
          <Checkbox
            id={`${id}-unscheduled`}
            checked={unscheduled}
            aria-describedby={error ? `${id}-at-error` : undefined}
            onCheckedChange={(checked) => onUnscheduled(checked === true)}
          />
          {DATE_TBD}
        </Label>
      )}
      <FieldError id={`${id}-at-error`} error={error} />
    </fieldset>
  );
}

/** A round already called off: added as Cancelled, keeping its date or Date TBD (docs/adr/0014). */
function CancelledField({ id, checked, onChange }: { id: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div>
      <Label htmlFor={id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-heading">
        <Checkbox id={id} checked={checked} aria-describedby={`${id}-hint`} onCheckedChange={(next) => onChange(next === true)} />
        {CANCELLED}
      </Label>
      <p id={`${id}-hint`} className="m-0 text-sm text-body">
        {CANCELLED_HINT}
      </p>
    </div>
  );
}
