"use client";

import { Lightbulb, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { EditButton } from "@/components/ui/edit-button";
import { FieldError, invalidProps } from "@/components/ui/field-error";
import { inputClasses } from "@/components/ui/input";
import { MarkdownView } from "@/components/ui/markdown-view";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { GetReadyFor } from "@/features/applications/application-when";
import { PLACEHOLDERS } from "@/features/applications/placeholders";
import { PrepLookBack, TakeawayShowsOn } from "@/features/applications/prep-look-back";
import { SaveStatus } from "@/components/ui/save-status";
import { useUnsavedChanges } from "@/features/applications/unsaved-changes";
import { NotebookBigfoot, WritingBigfoot } from "@/features/shell/illustrations";
import type { SaveResult, SaveTracker } from "@/hooks/use-save-status";
import { count } from "@/lib/format";
import {
  INTERVIEW_NOTES_FIELDS,
  INTERVIEW_NOTES_LABELS,
  INTERVIEW_NOTES_MAX_LENGTHS,
  INTERVIEW_PREP_NOTES_MAX_LENGTH,
  hasInterviewNotes,
  questions,
  type Interview,
  type InterviewNotesField,
  type PrepLookBack as LookBack,
  type PrepTakeaway,
} from "@/lib/applications";

/** Nothing to look back at, or nowhere a takeaway shows: what a page with no other applications passes. */
export const NO_LOOK_BACK: LookBack = { takeaways: [], theyAsked: null };
const NOWHERE: PrepTakeaway[] = [];

/** How long typing must stop before an interview notes field saves by itself. */
export const NOTES_PAUSE_MS = 1000;

/** A field of notes an interview carries: one of the interview notes fields, or its prep notes. */
export type NotesFieldName = InterviewNotesField | "prep_notes";

/** What saving a field came to: the problem found before sending, and the save itself if one was sent. */
export type NotesSave = { problem: string | undefined; sent: Promise<SaveResult> | null };

/** The id of a notes field's control. */
export function notesFieldId(interviewId: string, field: NotesFieldName) {
  return `${field}-${interviewId}`;
}

/**
 * An interview's notes on its interview page (BIG-178, BIG-179): what they asked, how it went and
 * takeaway for next time, written, read and cleared here. They read as text until edited: the
 * takeaway in its own card above, then how it went (Markdown, formatted: BIG-214) and They asked,
 * one question per line, with Edit at the top right (Add interview notes while there are none).
 * A completed interview with none opens straight into the three empty fields under "How did it go?";
 * an upcoming one is the "After" card, dashed with "Nothing yet, that's expected" until written
 * (BIG-180). The takeaway's card says which upcoming interviews' prep it shows on (BIG-181).
 * Edit turns them into fields, as the Details card does its details, and Done goes back to the
 * text, unless a save has failed or a field is over its limit: then focus goes to that field.
 * While there are none to read, Bigfoot writes in the card's empty right side (BIG-228).
 *
 * Each field saves by itself, as a draft, with its own save status: about a second after typing in
 * it stops, and when it's left. Each save replaces that field's last one, so what's stored is
 * exactly what was typed, and waits for the one before it, so two are never in flight for a field.
 * A field isn't remounted by a save: a value saved elsewhere only replaces what's typed when
 * nothing was typed over the old one.
 */
export function InterviewNotesForm({
  interview,
  upcoming,
  trackers,
  onSave,
  showsOn = NOWHERE,
}: {
  interview: Interview;
  /**
   * Still ahead: neither completed nor Abandoned (BIG-222). Only then does an empty card wait for
   * afterwards; an Abandoned one never took place, so nothing is expected and nothing asks how it went.
   */
  upcoming: boolean;
  /** The upcoming interviews whose prep shows this one's takeaway (takeawayShowsOn). */
  showsOn?: PrepTakeaway[];
  /** One per field, owned by the interview page's editor, so "Saved" outlasts this form re-rendering with the saved value. */
  trackers: Record<InterviewNotesField, SaveTracker>;
  /** Checks and saves one field, or says why not. */
  onSave: (field: InterviewNotesField, value: string | null) => NotesSave;
}) {
  // Fresh: a completed interview with nothing written yet opens straight into the fields.
  const [fresh] = useState(() => interview.completed && !hasInterviewNotes(interview));
  const [editing, setEditing] = useState(fresh);
  // Edit (or Add interview notes) was pressed: the first field takes focus. Not on arriving at the page.
  const [asked, setAsked] = useState(false);
  const headingId = useId();
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditingRef = useRef(editing);

  const reopen = (field: InterviewNotesField) => {
    setEditing(true);
    requestAnimationFrame(() => document.getElementById(notesFieldId(interview.id, field))?.focus());
  };
  const drafts = {
    what_they_asked: useNotesDraft(interview, "what_they_asked", onSave, reopen),
    how_it_went: useNotesDraft(interview, "how_it_went", onSave, reopen),
    takeaway: useNotesDraft(interview, "takeaway", onSave, reopen),
  };

  // Back from the fields, focus returns to the button that opened them.
  useEffect(() => {
    if (wasEditingRef.current && !editing) editRef.current?.focus();
    wasEditingRef.current = editing;
  }, [editing]);

  function edit() {
    setAsked(true);
    setEditing(true);
  }

  function done() {
    const stuck = INTERVIEW_NOTES_FIELDS.find((field) => {
      const problem = drafts[field].flush();
      return problem || trackers[field].status.phase === "failed";
    });
    if (stuck) {
      document.getElementById(notesFieldId(interview.id, stuck))?.focus();
      return;
    }
    setEditing(false);
  }

  const shown = Object.fromEntries(INTERVIEW_NOTES_FIELDS.map((field) => [field, drafts[field].draft.trim() || null])) as Record<
    InterviewNotesField,
    string | null
  >;
  const any = hasInterviewNotes(shown);
  // An upcoming interview with nothing written yet waits for afterwards.
  const empty = !any && !editing;
  const waiting = empty && upcoming;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {!editing && shown.takeaway && <TakeawayCard takeaway={shown.takeaway} showsOn={showsOn} />}
      <NotesCard labelledBy={headingId} editing={editing} waiting={waiting} empty={empty} Art={WritingBigfoot}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <NotesHeading id={headingId} justFinished={editing && fresh && !asked} after={upcoming} />
          {!editing && <NotesStatuses trackers={trackers} canEdit={any} editRef={editRef} onEdit={edit} />}
        </div>
        {editing ? (
          <>
            {INTERVIEW_NOTES_FIELDS.map((field, index) => (
              <NotesField
                key={field}
                id={notesFieldId(interview.id, field)}
                field={field}
                draft={drafts[field]}
                tracker={trackers[field]}
                focusOnOpen={asked && index === 0}
              />
            ))}
            <Button onClick={done} className="self-start">
              Done
            </Button>
          </>
        ) : (
          <NotesRead notes={shown} waiting={waiting} editRef={editRef} onAdd={edit} />
        )}
      </NotesCard>
    </div>
  );
}

/**
 * A notes card: outlined while editing, dashed while waiting for afterwards, and, while `empty`,
 * holding Bigfoot (`Art`) at its bottom right (BIG-228), with room kept for him so nothing runs
 * under him. He is out of the flow, so the card keeps its size, and as tall as the card allows up
 * to 150px; on a phone, smaller and lower, beside the card's last row. Decorative.
 */
function NotesCard({
  labelledBy,
  editing,
  waiting = false,
  empty,
  Art,
  children,
}: {
  labelledBy: string;
  editing: boolean;
  waiting?: boolean;
  empty: boolean;
  Art: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cardClasses(editing, waiting, empty)}>
      {children}
      {empty && (
        <Art className="pointer-events-none absolute right-3 bottom-2.5 h-[68px] w-auto sm:right-8 sm:h-[min(150px,calc(100%-1.25rem))]" />
      )}
    </section>
  );
}

/** The notes card's classes; an `empty` one keeps room at its right for Bigfoot. */
function cardClasses(editing: boolean, waiting: boolean, empty: boolean) {
  return [
    "card flex min-w-0 flex-col gap-4 p-5 sm:p-7",
    editing && "border-line-brand-subtle",
    waiting && "border-dashed",
    empty && "relative sm:pr-48",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Each field's save status, then Edit once there is something to edit. */
function NotesStatuses({
  trackers,
  canEdit,
  editRef,
  onEdit,
}: {
  trackers: Record<InterviewNotesField, SaveTracker>;
  canEdit: boolean;
  editRef: RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      {INTERVIEW_NOTES_FIELDS.map((field) => (
        <SaveStatus key={field} status={trackers[field].status} label={INTERVIEW_NOTES_LABELS[field]} onRetry={trackers[field].retry} />
      ))}
      {canEdit && <EditButton ref={editRef} label="Edit interview notes" onClick={onEdit} />}
    </span>
  );
}

/** The notes read as text, or, with none, says so with Add interview notes. */
function NotesRead({
  notes,
  waiting,
  editRef,
  onAdd,
}: {
  notes: Record<InterviewNotesField, string | null>;
  /** An upcoming interview with none: dashed "Nothing yet" instead of "No interview notes yet." */
  waiting: boolean;
  editRef: RefObject<HTMLButtonElement | null>;
  onAdd: () => void;
}) {
  if (hasInterviewNotes(notes)) return <NotesText howItWent={notes.how_it_went} whatTheyAsked={notes.what_they_asked} />;
  return (
    <div className="flex flex-col items-start gap-3">
      {waiting ? (
        <div className="flex flex-col gap-1">
          <p className="m-0 text-base font-medium text-heading">Nothing yet, that’s expected</p>
          <p className="m-0 text-base text-body">Write down how it went once it’s over.</p>
        </div>
      ) : (
        <p className="m-0 text-base text-body">No interview notes yet.</p>
      )}
      <Button ref={editRef} variant="secondary" onClick={onAdd}>
        Add interview notes
      </Button>
    </div>
  );
}

/**
 * The card's heading: "Interview notes" (under "After" before the interview), or "How did it go?"
 * for a completed interview just opened with none.
 */
function NotesHeading({ id, justFinished, after }: { id: string; justFinished: boolean; after: boolean }) {
  if (!justFinished) {
    return (
      <div className="flex flex-col gap-1">
        {after && <p className="m-0 type-eyebrow text-body">After</p>}
        <h2 id={id} className="m-0 type-section text-heading">
          Interview notes
        </h2>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="m-0 type-eyebrow text-fg-brand">Just finished · write it down while it’s fresh</p>
      <h2 id={id} className="m-0 type-section text-heading">
        How did it go?
      </h2>
      <p className="m-0 text-sm text-body">Two minutes now beats twenty from memory. Every field is optional.</p>
    </div>
  );
}

/** One field's draft: what's typed, why it can't be saved, and how to save it now. */
type NotesDraft = {
  draft: string;
  error: string | undefined;
  change: (value: string) => void;
  /** Saves what's typed now, if it differs from what's stored. Returns why it couldn't send it, if so. */
  flush: () => string | undefined;
};

/**
 * The draft of one interview notes or prep notes field: saved about a second after typing stops and when the
 * field is left (`flush`), one save at a time. A value saved elsewhere replaces the draft unless it
 * was typed over. Reports itself unsaved, so leaving the page asks first; Keep editing reopens it.
 */
function useNotesDraft<Field extends NotesFieldName>(
  interview: Interview,
  field: Field,
  onSave: (field: Field, value: string | null) => NotesSave,
  reopen: (field: Field) => void,
): NotesDraft {
  const saved = interview[field];
  const [draft, setDraft] = useState(saved ?? "");
  const [seen, setSeen] = useState(saved);
  // What the server holds, for the unsaved check: the saved value, or what a save just stored.
  const [stored, setStored] = useState(saved);
  const [error, setError] = useState<string | undefined>();

  // Timers and saves run after this render, so they read the latest of these, not their own render's.
  const draftRef = useRef(draft);
  const onSaveRef = useRef(onSave);
  const storedRef = useRef(saved);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sendingRef = useRef(false);
  const flushAgainRef = useRef(false);

  useEffect(() => {
    draftRef.current = draft;
    onSaveRef.current = onSave;
  });
  useEffect(() => {
    storedRef.current = saved;
  }, [saved]);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  // A value saved elsewhere replaces the draft, unless it was typed over; set during render, the
  // way React advises for state that follows a prop.
  if (saved !== seen) {
    setSeen(saved);
    setStored(saved);
    if ((draft.trim() || null) === seen) setDraft(saved ?? "");
  }

  // A draft still inside its typing pause, or whose save failed, is lost on leaving.
  useUnsavedChanges((draft.trim() || null) !== stored, () => reopen(field));

  function flush(): string | undefined {
    clearTimeout(timerRef.current);
    if (sendingRef.current) {
      flushAgainRef.current = true;
      return undefined;
    }
    // As the API stores it: ends trimmed, blank is none.
    const value = draftRef.current.trim() || null;
    if (value === storedRef.current) return undefined;
    const { problem, sent } = onSaveRef.current(field, value);
    setError(problem);
    if (!sent) return problem;
    sendingRef.current = true;
    void sent.then((result) => {
      sendingRef.current = false;
      if (result.ok) {
        storedRef.current = value;
        setStored(value);
      }
      if (flushAgainRef.current) {
        flushAgainRef.current = false;
        flush();
      }
    });
    return undefined;
  }

  return {
    draft,
    error,
    flush,
    change(value) {
      setDraft(value);
      setError(undefined);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, NOTES_PAUSE_MS);
    },
  };
}

/**
 * One field while editing: its label and save status, the field, and its character count near the
 * limit. How it went formats as it's written (BIG-214); They asked stays a plain list, one per line.
 */
function NotesField({
  id,
  field,
  draft,
  tracker,
  focusOnOpen,
}: {
  id: string;
  field: InterviewNotesField;
  draft: NotesDraft;
  tracker: SaveTracker;
  /** Pressing Edit or Add interview notes is the request to write; arriving at the page isn't. */
  focusOnOpen: boolean;
}) {
  const label = INTERVIEW_NOTES_LABELS[field];
  const max = INTERVIEW_NOTES_MAX_LENGTHS[field];
  const errorId = `${id}-error`;
  const labelId = `${id}-label`;
  const nearLimit = draft.draft.length >= max * 0.9;
  const focusRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // Focus once, when the fields open at the job seeker's request.
  const [focusFirst] = useState(focusOnOpen);
  useEffect(() => {
    if (focusFirst) focusRef.current?.focus();
  }, [focusFirst]);
  const shared = {
    id,
    value: draft.draft,
    maxLength: max,
    placeholder: PLACEHOLDERS[field],
    onBlur: () => void draft.flush(),
    ...invalidProps(errorId, draft.error),
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label id={labelId} htmlFor={id} className="text-sm font-bold text-heading">
          {label}
        </label>
        <SaveStatus status={tracker.status} label={label} onRetry={tracker.retry} />
      </div>
      {field === "how_it_went" ? (
        <RichTextEditor
          id={id}
          value={draft.draft}
          onChange={draft.change}
          onBlur={() => void draft.flush()}
          placeholder={PLACEHOLDERS[field]}
          labelledBy={labelId}
          errorId={errorId}
          error={draft.error}
          focusOnOpen={focusFirst}
        />
      ) : field === "takeaway" ? (
        <input ref={focusRef} {...shared} type="text" onChange={(e) => draft.change(e.target.value)} className={inputClasses} />
      ) : (
        <textarea
          ref={focusRef}
          {...shared}
          rows={3}
          onChange={(e) => draft.change(e.target.value)}
          // Grows with the text where the browser supports it; otherwise it scrolls and resizes.
          className={`${inputClasses} field-sizing-content max-h-96 min-h-20 resize-y`}
        />
      )}
      {nearLimit && (
        <span className="text-xs font-medium text-body">
          {count(draft.draft.length)} of {count(max)} characters
        </span>
      )}
      <FieldError id={errorId} error={draft.error} />
    </div>
  );
}

/** The takeaway, read: its own card above the notes, with a lightbulb and where it shows. */
function TakeawayCard({ takeaway, showsOn }: { takeaway: string; showsOn: PrepTakeaway[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="card flex min-w-0 gap-3 border-brand p-5 sm:p-6">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-fg-brand" aria-hidden />
      <div className="min-w-0">
        <h2 id={headingId} className="m-0 type-eyebrow text-fg-brand">
          {INTERVIEW_NOTES_LABELS.takeaway}
        </h2>
        <p className="m-0 mt-1 type-card-title break-words text-heading">{takeaway}</p>
        <TakeawayShowsOn showsOn={showsOn} />
      </div>
    </section>
  );
}

/** How it went formatted from its Markdown, then They asked as a list. */
function NotesText({ howItWent, whatTheyAsked }: { howItWent: string | null; whatTheyAsked: string | null }) {
  const asked = questions(whatTheyAsked);
  return (
    <div className="flex min-w-0 flex-col gap-4 type-lead break-words text-heading">
      {howItWent && <MarkdownView markdown={howItWent} />}
      {asked.length > 0 && <TheyAsked questions={asked} />}
    </div>
  );
}

/** What they asked, one question per line, as a list under "They asked". */
export function TheyAsked({ questions: asked, className = "" }: { questions: string[]; className?: string }) {
  const headingId = useId();
  // Keyed by their text, numbered when one repeats.
  const seen = new Map<string, number>();
  const items = asked.map((text) => {
    const seenCount = (seen.get(text) ?? 0) + 1;
    seen.set(text, seenCount);
    return { text, key: `${seenCount}:${text}` };
  });
  return (
    <div className={className}>
      <h3 id={headingId} className="m-0 type-eyebrow text-body">
        They asked
      </h3>
      <ul aria-labelledby={headingId} className="m-0 mt-2 flex list-disc flex-col gap-1 pl-5">
        {items.map((item) => (
          <li key={item.key}>{item.text}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * An interview's prep notes card (BIG-180): what the job seeker writes to get ready for it, kept
 * apart from the interview notes about how it went. Before the interview it is the first card
 * ("Get ready for Wednesday"); afterwards it folds under the interview notes, as their first lines
 * until opened, and is left out while empty. It reads, edits and saves like the interview notes:
 * as text until Edit, saving by itself with its own save status. Before the interview, the
 * takeaways that apply and They asked last time show under its heading (BIG-181). Empty before
 * the interview, Bigfoot holds a blank notebook in its right side (BIG-228).
 */
export function PrepNotesForm({
  interview,
  upcoming,
  tracker,
  onSave,
  lookBack = NO_LOOK_BACK,
}: {
  interview: Interview;
  /**
   * Still ahead: neither completed nor Abandoned. Only then is there "Get ready" and a look back; an
   * Abandoned one's notes stay open, as before it, with nothing ahead to get ready for (BIG-222).
   */
  upcoming: boolean;
  /** The takeaways and They asked last time this interview's prep looks back at (prepLookBack). */
  lookBack?: LookBack;
  /** Owned by the interview page's editor, so "Saved" outlasts this form re-rendering with the saved notes. */
  tracker: SaveTracker;
  /** Checks and saves the notes, or says why not. */
  onSave: (notes: string | null) => NotesSave;
}) {
  const folded = interview.completed;
  const [editing, setEditing] = useState(false);
  // Folded prep notes show their first lines until opened.
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditingRef = useRef(editing);
  const draft = useNotesDraft(
    interview,
    "prep_notes",
    (_field, value) => onSave(value),
    () => setEditing(true),
  );
  const notes = draft.draft.trim() || null;

  // Back from the field, focus returns to the button that opened it.
  useEffect(() => {
    if (wasEditingRef.current && !editing) editRef.current?.focus();
    wasEditingRef.current = editing;
  }, [editing]);

  function done() {
    const problem = draft.flush();
    if (problem || tracker.status.phase === "failed") {
      document.getElementById(notesFieldId(interview.id, "prep_notes"))?.focus();
      return;
    }
    setEditing(false);
  }

  // Prep notes of a completed interview that has none aren't shown empty.
  const empty = !notes && !editing;
  if (folded && empty) return null;
  return (
    <NotesCard labelledBy={headingId} editing={editing} empty={empty} Art={NotebookBigfoot}>
      <PrepHeading
        id={headingId}
        folded={folded}
        status={<SaveStatus status={tracker.status} label={PREP_NOTES_TITLE} onRetry={tracker.retry} />}
        edit={
          prepCanEdit({ editing, notes, folded, open }) && (
            <EditButton ref={editRef} label="Edit prep notes" onClick={() => setEditing(true)} />
          )
        }
      />
      {upcoming && <GetReadyLine at={interview.at} />}
      {upcoming && <PrepLookBack lookBack={lookBack} />}
      {editing ? (
        <PrepField id={notesFieldId(interview.id, "prep_notes")} headingId={headingId} draft={draft} onDone={done} />
      ) : (
        <PrepBody
          notes={notes}
          folded={folded}
          open={open}
          editRef={editRef}
          onToggle={() => setOpen((was) => !was)}
          onAdd={() => setEditing(true)}
        />
      )}
    </NotesCard>
  );
}

const PREP_NOTES_TITLE = "Prep notes";

/** Edit shows once there are notes to edit in full: not while editing, nor while they are still folded. */
function prepCanEdit({ editing, notes, folded, open }: { editing: boolean; notes: string | null; folded: boolean; open: boolean }) {
  return !editing && Boolean(notes) && (!folded || open);
}

/** How many lines of folded prep notes show before "Show prep notes". */
const FOLDED_LINES = 2;

/** The first lines of some notes, with "…" when there are more. */
function firstLines(notes: string): string {
  const lines = notes.split("\n").filter((line) => line.trim());
  return lines.length > FOLDED_LINES ? `${lines.slice(0, FOLDED_LINES).join("\n")}\n…` : lines.join("\n");
}

/** "Get ready for Wednesday", above prep notes before the interview. */
/** "Get ready for Wednesday", or just "Get ready" for an Unscheduled interview, which has no day yet. */
function GetReadyLine({ at }: { at: string | null }) {
  return <p className="m-0 text-base font-medium text-heading">{at === null ? "Get ready" : <GetReadyFor at={at} />}</p>;
}

/** The prep notes heading, with its "Before" label while the interview is ahead, the save status and Edit. */
function PrepHeading({ id, folded, status, edit }: { id: string; folded: boolean; status: ReactNode; edit: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-col gap-1">
        {!folded && <p className="m-0 type-eyebrow text-body">Before</p>}
        <h2 id={id} className={`m-0 text-heading ${folded ? "type-card-title" : "type-section"}`}>
          {PREP_NOTES_TITLE}
        </h2>
      </div>
      <span className="inline-flex flex-wrap items-center gap-3">
        {status}
        {edit}
      </span>
    </div>
  );
}

/** Prep notes read as text, or, with none, the Add prep notes button. */
function PrepBody({
  notes,
  folded,
  open,
  editRef,
  onToggle,
  onAdd,
}: {
  notes: string | null;
  folded: boolean;
  open: boolean;
  editRef: RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  onAdd: () => void;
}) {
  if (notes) return <PrepRead notes={notes} folded={folded} open={open} onToggle={onToggle} />;
  return (
    <Button ref={editRef} variant="secondary" className="self-start" onClick={onAdd}>
      <Plus className="size-4" aria-hidden />
      Add prep notes
    </Button>
  );
}

/** Prep notes as text: whole, or while folded their first lines with Show or Hide prep notes. */
function PrepRead({ notes, folded, open, onToggle }: { notes: string; folded: boolean; open: boolean; onToggle: () => void }) {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-4 type-lead break-words text-heading">
        <MarkdownView markdown={folded && !open ? firstLines(notes) : notes} />
      </div>
      {folded && (
        <Button variant="tertiary" className="self-start px-2.5" onClick={onToggle} aria-expanded={open}>
          {open ? "Hide prep notes" : "Show prep notes"}
        </Button>
      )}
    </>
  );
}

/** The prep notes field that formats as it's written and saves by itself, its character count near the limit, its error and Done. */
function PrepField({ id, headingId, draft, onDone }: { id: string; headingId: string; draft: NotesDraft; onDone: () => void }) {
  const errorId = `${id}-error`;
  const max = INTERVIEW_PREP_NOTES_MAX_LENGTH;
  return (
    <>
      <div>
        <RichTextEditor
          id={id}
          value={draft.draft}
          onChange={draft.change}
          onBlur={() => void draft.flush()}
          placeholder={PLACEHOLDERS.prep_notes}
          labelledBy={headingId}
          errorId={errorId}
          error={draft.error}
          // Pressing Edit or Add is the request to write.
          focusOnOpen
        />
        {draft.draft.length >= max * 0.9 && (
          <span className="text-xs font-medium text-body">
            {count(draft.draft.length)} of {count(max)} characters
          </span>
        )}
        <FieldError id={errorId} error={draft.error} />
      </div>
      <Button onClick={onDone} className="self-start">
        Done
      </Button>
    </>
  );
}
