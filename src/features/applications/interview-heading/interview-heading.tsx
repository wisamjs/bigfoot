"use client";

import { Pencil, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type Ref } from "react";
import { deleteInterviewAndLeaveAction, updateInterviewAction } from "@/app/applications/actions";
import {
  Badge,
  Button,
  DateTimePicker,
  splitDateTime,
  type DateAndTime,
  Field,
  GroupLabel,
  FieldError,
  invalidProps,
  Input,
  Label,
  MoreMenu,
  MoreMenuItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  SaveStatus,
} from "@/components/ui";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSaveStatus } from "@/hooks/use-save-status";
import { DeleteInterviewDialog } from "@/features/applications/application-dialogs/application-dialogs";
import { CategoryBadge } from "@/components/shared";
import { DaysFromToday, InterviewDayTime } from "@/features/applications/application-when/application-when";
import { EditableHeading } from "@/features/applications/editable-heading/editable-heading";
import { fromLocalInput, toLocalInput } from "@/features/applications/local-datetime/local-datetime";
import { applicationHref } from "@/lib/routes";
import {
  ParticipantsField,
  blankDraft,
  draftsOf,
  participantInputs,
  participantsProblem,
  type ParticipantDraft,
  type ParticipantsProblem,
} from "@/features/applications/participants-field/participants-field";
import { CANCELLED_PILL, closedTone, UNSCHEDULED_PILL } from "@/components/shared";
import { useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import {
  applicationParticipants,
  categoryLabel,
  CANCELLED,
  INTERVIEW_CATEGORIES,
  INTERVIEW_TITLE_MAX_LENGTH,
  closedLabel,
  isClosed,
  roundNumber,
  STATUS_OPTIONS,
  type Application,
  type Interview,
  titleForCategory,
  withParticipants,
  type InterviewCategory,
  type InterviewFields,
  type Participant,
  type ParticipantInput,
} from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";
import { interviewErrors, isValid, participantsError, type FieldErrors } from "@/lib/validation";

type Saved = Pick<Interview, "category" | "title" | "at" | "cancelled" | "participants">;
/**
 * `noDate` is Date TBD, the switch beside the date: on, the date and time are cleared. `cancelled`
 * is the Cancelled switch under them, which keeps the date (docs/adr/0014).
 */
type Values = Pick<Interview, "category" | "title" | "cancelled"> & DateAndTime & { noDate: boolean; participants: ParticipantDraft[] };

/** What the save status and Retry name: the fields Edit details changes. */
const STATUS_LABEL = "Details";

/**
 * The fields as Edit details opens them. `addingDate` (Add the date) opens an Unscheduled
 * interview with Date TBD off and the date ready to pick, still empty: nothing is assumed.
 */
function valuesOf(saved: Saved, addingDate = false): Values {
  return {
    category: saved.category,
    title: saved.title,
    ...splitDateTime(toLocalInput(saved.at)),
    noDate: !addingDate && saved.at === null,
    cancelled: saved.cancelled,
    // An interview from before participants starts with a blank row to fill in.
    participants: saved.participants.length > 0 ? draftsOf(saved.participants) : [blankDraft()],
  };
}

/** Saved participants as the API takes them, to compare with what the field would send. */
function inputsOf(participants: Participant[]): ParticipantInput[] {
  return participants.map(({ id, role, name }) => ({ id, role, name }));
}

/** Whether two lists of participants say the same thing, in the same order. */
function sameParticipants(a: Participant[], b: Participant[]) {
  return JSON.stringify(inputsOf(a)) === JSON.stringify(inputsOf(b));
}

/** The date and time as a datetime-local value; "" without a date. */
function localOf(values: DateAndTime) {
  return values.date ? `${values.date}T${values.time}` : "";
}

/**
 * Whether two sets of fields say the same thing, field by field, as they'd be saved: a change typed
 * and taken back again is no change.
 */
function sameValues(a: Values, b: Values) {
  return (
    a.category === b.category &&
    a.title.trim() === b.title.trim() &&
    a.noDate === b.noDate &&
    a.cancelled === b.cancelled &&
    localOf(a) === localOf(b) &&
    JSON.stringify(participantInputs(a.participants).inputs) === JSON.stringify(participantInputs(b.participants).inputs)
  );
}

/**
 * What differs from what's saved. A date without a time is no date: no time is assumed. Turning
 * Date TBD on clears the date (`noDate`); turning it off sends the date given, or no date for
 * validation to ask for (docs/adr/0009). Cancelled is sent on its own, and never touches the date.
 */
function changesOf(values: Values, saved: Saved): Partial<InterviewFields> {
  const changes: Partial<InterviewFields> = dateChange(values, saved);
  if (values.category !== saved.category) changes.category = values.category;
  if (values.title.trim() !== saved.title) changes.title = values.title.trim();
  if (values.cancelled !== saved.cancelled) changes.cancelled = values.cancelled;
  const { inputs } = participantInputs(values.participants);
  if (JSON.stringify(inputs) !== JSON.stringify(inputsOf(saved.participants))) changes.participants = inputs;
  return changes;
}

/** changesOf's date: none when it's as saved. */
function dateChange(values: Values, saved: Saved): Partial<InterviewFields> {
  const wasNoDate = saved.at === null;
  if (values.noDate) return wasNoDate ? {} : { at: null, noDate: true };
  if (!wasNoDate && localOf(values) === toLocalInput(saved.at)) return {};
  return { at: values.date && values.time ? fromLocalInput(localOf(values)) : null };
}

/** Whether two saved versions of the interview are the same. */
function sameSaved(a: Saved, b: Saved): boolean {
  return (
    a.category === b.category &&
    a.title === b.title &&
    a.at === b.at &&
    a.cancelled === b.cancelled &&
    sameParticipants(a.participants, b.participants)
  );
}

/**
 * The title follows a new category while it's still the old category's name. Date TBD makes an
 * interview Unscheduled (docs/adr/0009); on a Closed application only a Cancelled one can have it,
 * as any other took place. Cancelled keeps the date, on Active and Closed applications alike.
 */
export function InterviewHeading({ app, interview, editOnOpen = false }: { app: Application; interview: Interview; editOnOpen?: boolean }) {
  const id = useId();
  const saved: Saved = {
    category: interview.category,
    title: interview.title,
    at: interview.at,
    cancelled: interview.cancelled,
    participants: interview.participants,
  };
  const [shown, setShown] = useState(saved);
  const [seen, setSeen] = useState(saved);
  // Add the date on the application page opens this page with Edit details already open.
  const [editing, setEditing] = useState(editOnOpen);
  // Add the date is only for an Active application's Unscheduled interview; a Closed one's opens as saved.
  const [values, setValues] = useState(() => valuesOf(saved, editOnOpen && !isClosed(app)));
  // What Edit details opened with, so Add the date's Date TBD off isn't a change to ask about on leaving.
  const [opened, setOpened] = useState(values);
  const [errors, setErrors] = useState<FieldErrors>({});
  // The participants row a problem is about, to mark it.
  const [participantsKey, setParticipantsKey] = useState<string | undefined>();
  const tracker = useSaveStatus();
  const categoryRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState<Interview | null>(null);
  // Only read while the menu is open and when editing ends, so the server's guess never shows.
  const wide = useMediaQuery("(min-width: 640px)");
  const dateId = `${id}-at`;
  // A Closed application's interview took place, with a date in the past, unless it was Cancelled.
  const tookPlace = isClosed(app) && !values.cancelled;
  const noDateChoice = tookPlace ? null : DATE_TBD;

  // Taken in when it changes elsewhere, set during render the way React advises for state that follows a prop.
  if (!sameSaved(saved, seen)) {
    setSeen(saved);
    setShown(saved);
  }

  const changed = editing && !sameValues(values, opened) && Object.keys(changesOf(values, shown)).length > 0;
  const focusDate = () => document.getElementById(dateId)?.focus();
  const participantsId = `${id}-participants`;
  const focusParticipants = (key?: string) =>
    (
      document.getElementById(`${participantsId}-${key ?? values.participants[0]?.key}-role`) ??
      document.getElementById(`${participantsId}-add`)
    )?.focus();
  const focusProblem = (problems: FieldErrors, key?: string) => {
    if (problems.category) categoryRef.current?.focus();
    else if (problems.title) titleRef.current?.focus();
    else if (problems.at) focusDate();
    else if (problems.participants) focusParticipants(key);
    else categoryRef.current?.focus();
  };
  useUnsavedChanges(changed, () => focusProblem(errors, participantsKey));

  /** Opens Edit details; `toParticipants` puts focus in the participants instead of the category. */
  function startEditing(toParticipants = false) {
    const next = valuesOf(shown);
    setValues(next);
    setOpened(next);
    setErrors({});
    setParticipantsKey(undefined);
    setEditing(true);
    if (toParticipants) {
      requestAnimationFrame(() => document.getElementById(`${participantsId}-${next.participants[0].key}-role`)?.focus());
    }
  }

  function stopEditing() {
    setEditing(false);
    setErrors({});
    setParticipantsKey(undefined);
  }

  async function save() {
    if (tracker.saving) return;
    const changes = changesOf(values, shown);
    // Edit details needs someone, even when only the title changes on an interview from before participants.
    const { inputs, keys } = participantInputs(values.participants);
    const people = participantsProblem(participantsError(inputs), keys);
    if (Object.keys(changes).length === 0 && !people) {
      stopEditing();
      return;
    }
    const problems = interviewErrors(changes, { noDateChoice, latest: tookPlace ? new Date() : undefined });
    if (people) problems.participants = people.message;
    setErrors(problems);
    setParticipantsKey(people?.key);
    if (!isValid(problems)) {
      focusProblem(problems, people?.key);
      return;
    }
    const result = await tracker.run(async () => {
      const outcome = await updateInterviewAction(app.id, interview.id, changes);
      if (!outcome.ok && outcome.fieldErrors) setErrors(outcome.fieldErrors);
      return outcome;
    });
    if (result.ok) {
      setShown((prev) => ({
        category: changes.category ?? prev.category,
        title: changes.title ?? prev.title,
        at: "at" in changes ? (changes.at ?? null) : prev.at,
        cancelled: changes.cancelled ?? prev.cancelled,
        // Until the page reloads with their ids, someone new is shown by what was typed.
        participants: changes.participants
          ? changes.participants.map((p, i) => ({ id: p.id ?? `new-${i}`, role: p.role, name: p.name }))
          : prev.participants,
      }));
      stopEditing();
    }
  }

  const title = shown.title;
  const round = roundNumber(app, interview);
  const display = (
    // A grid, so the actions sit at the top right on a phone and, from sm, centred on the date row,
    // while staying last in tab order.
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
      <div className="col-start-1 min-w-0">
        <p className="m-0 type-body break-words text-body">
          {/* Brand pink, so a link (hierarchy.md, Signifiers 1). */}
          <Button asChild variant="link">
            <Link href={applicationHref(app.id)}>{app.company}</Link>
          </Button>{" "}
          · {app.title}
        </p>
        <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="type-section text-heading">Round {round}</span>
          <CategoryBadge category={shown.category} />
        </p>
        <h1 className="m-0 mt-1 type-page-title break-words text-heading">
          {/* The Round line above is in the heading's name too, as screen readers announce only the h1. */}
          <span className="sr-only">{`Round ${round} · `}</span>
          {title}
        </h1>
        <Participants participants={shown.participants} onAdd={() => startEditing(true)} />
      </div>
      <div className="col-start-1 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <WhenLine at={shown.at} />
        <WhenBadge app={app} at={shown.at} cancelled={shown.cancelled} completed={interview.completed} />
        <ClosedBadge app={app} />
      </div>
      <div className="col-start-1">
        <SaveStatus status={tracker.status} label={STATUS_LABEL} onRetry={tracker.retry} />
      </div>
      <div className="col-start-2 row-start-1 flex items-center gap-3 self-start sm:row-start-2 sm:mt-3 sm:self-center">
        <Button ref={editRef} variant="tertiary" className="hidden sm:inline-flex" onClick={() => startEditing()}>
          <Pencil className="size-4" aria-hidden />
          Edit details
        </Button>
        <InterviewMenu title={title} ref={moreRef} showEdit={!wide} onEdit={() => startEditing()} onDelete={() => setDeleting(interview)} />
      </div>
      <DeleteInterviewDialog
        interview={deleting}
        onConfirm={(gone) => deleteInterviewAndLeaveAction(app.id, gone.id)}
        onClose={() => setDeleting(null)}
        // The action goes to the application page once it has deleted, so nothing is left to do here.
        onDeleted={() => {}}
      />
    </div>
  );

  return (
    <EditableHeading
      title={title}
      display={display}
      editLabel="Edit details"
      statusLabel={STATUS_LABEL}
      editing={editing}
      onSave={() => void save()}
      onCancel={() => {
        setValues(valuesOf(shown));
        stopEditing();
      }}
      returnFocus={() => (wide ? editRef : moreRef).current?.focus()}
      tracker={tracker}
      errors={errors}
    >
      <Field label="Category" required id={`${id}-category`} error={errors.category}>
        <Select
          value={values.category}
          required
          onValueChange={(value) => {
            const category = value as InterviewCategory;
            setValues((prev) => ({ ...prev, category, title: titleForCategory(prev.title, prev.category, category) }));
            setErrors((prev) => ({ ...prev, category: undefined }));
          }}
        >
          <SelectTrigger
            ref={categoryRef}
            id={`${id}-category`}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- Pressing the edit button is the request to change these.
            autoFocus
            {...invalidProps(`${id}-category-error`, errors.category)}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INTERVIEW_CATEGORIES.map((category) => (
              <SelectItem key={category} value={category}>
                {categoryLabel(category)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Title" required id={`${id}-title`} error={errors.title}>
        <Input
          ref={titleRef}
          id={`${id}-title`}
          value={values.title}
          required
          maxLength={INTERVIEW_TITLE_MAX_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            const title = e.target.value;
            setValues((prev) => ({ ...prev, title }));
            setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          {...invalidProps(`${id}-title-error`, errors.title)}
        />
      </Field>
      <DateField
        id={dateId}
        values={values}
        error={errors.at}
        saving={tracker.saving}
        noDateChoice={noDateChoice}
        onInput={(next) => {
          setValues((prev) => ({ ...prev, ...next }));
          setErrors((prev) => ({ ...prev, at: shown.at || next.date ? undefined : prev.at }));
        }}
        onNoDate={(noDate) => {
          setValues((prev) => ({ ...prev, noDate, date: "", time: "" }));
          setErrors((prev) => ({ ...prev, at: undefined }));
        }}
      />
      <CancelledField
        id={`${id}-cancelled`}
        checked={values.cancelled}
        saving={tracker.saving}
        onChange={(cancelled) => {
          // Turned off on a Closed application, Date TBD goes too: the interview took place, so it needs its date.
          setValues((prev) => ({ ...prev, cancelled, noDate: prev.noDate && (cancelled || !isClosed(app)) }));
          setErrors((prev) => ({ ...prev, at: undefined }));
        }}
      />
      <ParticipantsField
        id={participantsId}
        value={values.participants}
        disabled={tracker.saving}
        onChange={(participants) => {
          setValues((prev) => ({ ...prev, participants }));
          setErrors((prev) => ({ ...prev, participants: undefined }));
          setParticipantsKey(undefined);
        }}
        known={applicationParticipants(app)}
        problem={errors.participants ? ({ message: errors.participants, key: participantsKey } satisfies ParticipantsProblem) : undefined}
      />
    </EditableHeading>
  );
}

/** The day and time, or Date TBD when the interview has no date, Cancelled or not. */
function WhenLine({ at }: { at: string | null }) {
  return <p className="m-0 type-lead text-body">{at === null ? DATE_TBD : <InterviewDayTime at={at} />}</p>;
}

/**
 * Edit details' date and time, and beside them Date TBD, which leaves the date out, where it's
 * offered (`noDateChoice`). On, it clears and disables them, as the date picker mounts again empty.
 */
function DateField({
  id,
  values,
  error,
  saving,
  noDateChoice,
  onInput,
  onNoDate,
}: {
  id: string;
  values: Values;
  error: string | undefined;
  saving: boolean;
  noDateChoice: typeof DATE_TBD | null;
  onInput: (next: DateAndTime) => void;
  onNoDate: (noDate: boolean) => void;
}) {
  return (
    <div>
      <GroupLabel id={`${id}-label`} required>
        Date and time
      </GroupLabel>
      <fieldset aria-labelledby={`${id}-label`} className="m-0 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-0 p-0">
        <div className="min-w-0 grow basis-80">
          <DateTimePicker
            key={values.noDate ? "no-date" : "dated"}
            id={id}
            dateLabel="Date"
            timeLabel="Time"
            value={localOf(values)}
            disabled={saving || values.noDate}
            onInput={onInput}
            invalid={error ? { date: true, time: true } : undefined}
            aria-describedby={`${id}-error`}
          />
        </div>
        {noDateChoice && (
          <Label
            htmlFor={`${id}-no-date`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-heading"
          >
            <Switch
              id={`${id}-no-date`}
              checked={values.noDate}
              disabled={saving}
              aria-describedby={error ? `${id}-error` : undefined}
              onCheckedChange={onNoDate}
            />
            {noDateChoice}
          </Label>
        )}
      </fieldset>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** The Cancelled switch: booked and called off, keeping its date (GLOSSARY.md, Cancelled). */
function CancelledField({
  id,
  checked,
  saving,
  onChange,
}: {
  id: string;
  checked: boolean;
  saving: boolean;
  onChange: (cancelled: boolean) => void;
}) {
  return (
    <div>
      <Label htmlFor={id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-heading">
        <Switch id={id} checked={checked} disabled={saving} aria-describedby={`${id}-hint`} onCheckedChange={onChange} />
        {CANCELLED}
      </Label>
      <p id={`${id}-hint`} className="m-0 text-sm text-body">
        Booked, then called off. It keeps its date and counts as a round you reached.
      </p>
    </div>
  );
}

/** Who the job seeker is meeting, or a button to add them when nobody is recorded yet. */
function Participants({ participants, onAdd }: { participants: Participant[]; onAdd: () => void }) {
  const line = withParticipants(participants);
  if (line) return <p className="m-0 mt-2 type-lead break-words text-body">{line}</p>;
  return (
    <Button variant="tertiary" size="sm" className="mt-2" onClick={onAdd}>
      <UserPlus className="size-4" aria-hidden />
      Add who you’re meeting
    </Button>
  );
}

/** Where the interview stands, as a pill coloured by its state. */
function WhenBadge({ app, at, cancelled, completed }: { app: Application; at: string | null; cancelled: boolean; completed: boolean }) {
  if (cancelled) {
    return (
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${CANCELLED_PILL.pill}`}>
        <span aria-hidden className={`size-2 rounded-full ${CANCELLED_PILL.dot}`} />
        {CANCELLED}
      </span>
    );
  }
  if (at === null) {
    return (
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${UNSCHEDULED_PILL.pill}`}>
        <span aria-hidden className={`size-2 rounded-full ${UNSCHEDULED_PILL.dot}`} />
        Upcoming · date TBD
      </span>
    );
  }
  const tone = completed
    ? app.status === "closed"
      ? { pill: "border-tone-gray-line bg-tone-gray text-tone-gray-fg", dot: "bg-tone-gray-fg" }
      : { pill: "border-line-success-subtle bg-success-soft text-fg-success-strong", dot: "bg-fg-success-strong" }
    : { pill: "border-tone-blue-line bg-tone-blue text-tone-blue-fg", dot: "bg-tone-blue-fg" };
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${tone.pill}`}>
      <span aria-hidden className={`size-2 rounded-full ${tone.dot}`} />
      {completed ? "Completed" : "Upcoming"}
      {" · "}
      <DaysFromToday date={at} />
    </span>
  );
}

/** How the application ended once it is Closed (its cause, else its outcome); nothing while it is Active. */
function ClosedBadge({ app }: { app: Application }) {
  if (!app.outcome) return null;
  return (
    <Badge tone={closedTone(app)} pill>
      {`${STATUS_OPTIONS[app.status].label} · ${closedLabel(app)}`}
    </Badge>
  );
}

/**
 * ⋯: Delete interview, and on a phone Edit details above it. `ref` reaches ⋯, for focus to go back
 * there when Edit details, started from it, ends.
 */
function InterviewMenu({
  title,
  ref,
  showEdit,
  onEdit,
  onDelete,
}: {
  title: string;
  ref: Ref<HTMLButtonElement>;
  showEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <MoreMenu label={`More actions, ${title}`} ref={ref}>
      {showEdit && (
        <MoreMenuItem onSelect={onEdit}>
          <Pencil aria-hidden />
          Edit details
        </MoreMenuItem>
      )}
      <MoreMenuItem variant="destructive" opensDialog onSelect={onDelete}>
        <Trash2 aria-hidden />
        Delete interview
      </MoreMenuItem>
    </MoreMenu>
  );
}
