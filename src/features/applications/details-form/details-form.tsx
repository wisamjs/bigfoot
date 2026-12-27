"use client";

import { Eye, EyeOff, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Card, EditButton, ExternalLink, RequiredNote, SaveStatus } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { DaysFromToday } from "@/features/applications/application-when/application-when";
import { useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import {
  apiValue,
  DETAIL_FIELDS,
  DetailsFields,
  FormAlert,
  type DetailField,
  type DetailValues,
  useDetails,
} from "@/features/applications/details-fields/details-fields";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import {
  CAUSE_OPTIONS,
  isPosting,
  OUTCOME_OPTIONS,
  parseDay,
  postingHost,
  SOURCE_OPTIONS,
  type Application,
  type Posting,
} from "@/lib/applications";
import { dayWithYear } from "@/lib/format";
import { dateOrderError } from "@/lib/validation";
import { useAppActions } from "@/features/shell";

/** What screen readers hear before each detail's save status. */
const LABELS: Record<DetailField, string> = {
  company: "Company",
  title: "Title",
  applied_on: "Applied date",
  source: "Source",
  closed_on: "Closed date",
  outcome_note: "Outcome note",
  location: "Location",
  office_days: "Days in office",
  salary: "Salary",
  posting_url: "Posting link",
};

/** An application's dates, source, and outcome note as saved; none for a posting, which has none of them. */
function savedEnding(app: Application | Posting): Pick<DetailValues, "applied_on" | "source" | "closed_on" | "outcome_note"> {
  if (isPosting(app)) return { applied_on: "", source: "", closed_on: "", outcome_note: "" };
  return { applied_on: app.applied_on, source: app.source, closed_on: app.closed_on ?? "", outcome_note: app.outcome_note ?? "" };
}

/** The details as the application or posting has them saved: what each field is compared with when it's left. */
function savedDetails(app: Application | Posting): DetailValues {
  return {
    company: app.company,
    title: app.title,
    ...savedEnding(app),
    location: app.location ?? "",
    office_days: app.office_days ? String(app.office_days) : "",
    salary: app.salary ?? "",
    posting_url: app.posting_url ?? "",
  };
}

/**
 * What's typed lives here, not in the fields, so it outlasts a save re-rendering the page. A field
 * takes a saved value only when nothing was typed over the old one, so a save never resets it.
 */
export function DetailsCard({ app }: { app: Application | Posting }) {
  const { updateApplicationAction, updatePostingAction } = useAppActions();
  const saved = savedDetails(app);
  const [seen, setSeen] = useState(saved);
  const [editing, setEditing] = useState(false);
  const details = useDetails(saved);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditingRef = useRef(editing);
  // One tracker per detail, so each shows its own status.
  const saves: Record<DetailField, ReturnType<typeof useSaveStatus>> = {
    company: useSaveStatus(),
    title: useSaveStatus(),
    applied_on: useSaveStatus(),
    source: useSaveStatus(),
    closed_on: useSaveStatus(),
    outcome_note: useSaveStatus(),
    location: useSaveStatus(),
    office_days: useSaveStatus(),
    salary: useSaveStatus(),
    posting_url: useSaveStatus(),
  };

  // Set during render, the way React advises for state that follows a prop.
  const elsewhere = DETAIL_FIELDS.filter((name) => saved[name] !== seen[name]);
  if (elsewhere.length > 0) {
    setSeen(saved);
    const untouched = elsewhere.filter((name) => details.values[name].trim() === seen[name]);
    details.adopt(Object.fromEntries(untouched.map((name) => [name, saved[name]])));
  }

  // A detail typed but not yet left, one that failed its check, or one whose save failed: each
  // still differs from what's saved.
  const unsavedDetail = DETAIL_FIELDS.find((name) => details.values[name].trim() !== saved[name]);
  const focusDetail = (name: DetailField) => document.getElementById(`${details.id}-${name}`)?.focus();
  useUnsavedChanges(unsavedDetail !== undefined, () => {
    if (unsavedDetail) focusDetail(unsavedDetail);
  });

  // An add link opens the fields at its detail.
  function add(name: DetailField) {
    setEditing(true);
    requestAnimationFrame(() => focusDetail(name));
  }

  // Back from the fields, focus returns to the edit button that opened them.
  useEffect(() => {
    if (wasEditingRef.current && !editing) editRef.current?.focus();
    wasEditingRef.current = editing;
  }, [editing]);

  function commit(name: DetailField, value: string) {
    if (value.trim() === saved[name]) return;
    const next = apiValue(name, value);
    // The closed date stays between the applied date and today, in the viewer's time zone.
    // A posting has neither date to edit.
    const order =
      !isPosting(app) && (name === "applied_on" || name === "closed_on")
        ? dateOrderError({ [name]: next as string | null }, app, todayLocal())
        : null;
    if (!details.checkField(name, next, order)) return;
    // Days in office are picked under Hybrid: sending it too keeps them valid however saves interleave.
    const changes = name === "office_days" ? { location: "hybrid" as const, office_days: next as number | null } : { [name]: next };
    void saves[name].run(async () => {
      const result = isPosting(app) ? await updatePostingAction(app.id, changes) : await updateApplicationAction(app.id, changes);
      if (!result.ok && result.fieldErrors) details.setFieldErrors((prev) => ({ ...prev, ...result.fieldErrors }));
      return result;
    });
  }

  function done() {
    // A field that needs fixing, or whose save failed, keeps the fields open until it's fixed.
    const stuck = DETAIL_FIELDS.find((name) => details.fieldErrors[name] || saves[name].status.phase === "failed");
    if (stuck) focusDetail(stuck);
    else setEditing(false);
  }

  return (
    <Card edge={editing ? "brand" : "line"} asChild>
      <section aria-labelledby={`${details.id}-heading`} className="flex flex-col gap-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`${details.id}-heading`} className="m-0 type-section text-heading">
            {editing ? "Edit details" : "Details"}
          </h2>
          {editing ? <RequiredNote /> : <EditButton ref={editRef} label="Edit details" onClick={() => setEditing(true)} />}
        </div>
        {editing ? (
          <>
            <DetailsFields
              details={details}
              app={app}
              salary
              onCommit={commit}
              status={(name) => <SaveStatus status={saves[name].status} label={LABELS[name]} onRetry={saves[name].retry} />}
            />
            <FormAlert message={details.invalid} />
            <Button onClick={done} className="self-start">
              Done
            </Button>
          </>
        ) : (
          <DetailsText app={app} onAdd={add} />
        )}
      </section>
    </Card>
  );
}

/**
 * The details as text: the applied date and how long ago, and the source (neither for a posting), when a Closed application ended, the salary
 * behind Reveal, and the posting link. A detail not added yet is an add link (hierarchy.md,
 * Hierarchy 5), which `onAdd` opens the fields at.
 */
function DetailsText({ app, onAdd }: { app: Application | Posting; onAdd: (name: DetailField) => void }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-5 xl:grid-cols-1">
      {!isPosting(app) && (
        <Detail term="Applied">
          <AppliedOn date={app.applied_on} />
        </Detail>
      )}
      {!isPosting(app) && <Detail term="Source">{SOURCE_OPTIONS[app.source].label}</Detail>}
      {!isPosting(app) && app.status === "closed" && (
        <Detail term="Ended">
          <Ended app={app} onAdd={() => onAdd("closed_on")} />
        </Detail>
      )}
      <Detail term="Salary" className="order-last col-span-2 xl:order-none xl:col-span-1">
        <Salary salary={app.salary} onAdd={() => onAdd("salary")} />
      </Detail>
      <Detail term="Posting link">
        <PostingLink url={app.posting_url} onAdd={() => onAdd("posting_url")} />
      </Detail>
    </dl>
  );
}

function Detail({ term, className = "", children }: { term: string; className?: string; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-sm text-body">{term}</dt>
      <dd className="m-0 mt-1 text-base font-medium break-words text-heading">{children}</dd>
    </div>
  );
}

/** The applied date, and from sm up how long ago. */
function AppliedOn({ date }: { date: string }) {
  return (
    <>
      <time dateTime={date}>{dayWithYear(parseDay(date))}</time>
      <span className="hidden font-normal text-body sm:inline">
        {" · "}
        <DaysFromToday date={date} />
      </span>
    </>
  );
}

/** The closed date, or a button to add one, then the outcome and its cause. */
function Ended({ app, onAdd }: { app: Application; onAdd: () => void }) {
  return (
    <>
      {app.closed_on ? (
        <time dateTime={app.closed_on}>{dayWithYear(parseDay(app.closed_on))}</time>
      ) : (
        <AddDetail label="closed date" onClick={onAdd} />
      )}
      {app.outcome && ` · ${OUTCOME_OPTIONS[app.outcome].label}`}
      {app.cause && ` · ${CAUSE_OPTIONS[app.cause].label}`}
    </>
  );
}

/** Dots and Reveal, against someone looking at the screen; the salary once revealed, and Hide. */
function Salary({ salary, onAdd }: { salary: string | null; onAdd: () => void }) {
  const [revealed, setRevealed] = useState(false);
  if (!salary) return <AddDetail label="salary" onClick={onAdd} />;
  return (
    <span className="flex items-center justify-between gap-3">
      {revealed ? (
        <span className="min-w-0 break-words">{salary}</span>
      ) : (
        <span className="tracking-widest">
          <span aria-hidden>••••••••</span>
          <span className="sr-only">Hidden</span>
        </span>
      )}
      <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setRevealed(!revealed)}>
        {revealed ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        {revealed ? "Hide" : "Reveal"}
        <span className="sr-only"> salary</span>
      </Button>
    </span>
  );
}

/** The posting link's host name ("careers.example.com"), opening the posting in a new tab. */
function PostingLink({ url, onAdd }: { url: string | null; onAdd: () => void }) {
  const host = postingHost(url);
  if (!url || !host) return <AddDetail label="posting link" onClick={onAdd} />;
  return (
    // wrap-anywhere: a long host name wraps in a narrow card instead of running out of it.
    <Button asChild variant="link" className="wrap-anywhere">
      <ExternalLink href={url}>
        {host}
        <span aria-hidden>↗</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </ExternalLink>
    </Button>
  );
}

/** "+ Add salary": a detail not added yet, lighter than a value, as a link that opens its field. */
function AddDetail({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="link" onClick={onClick} className="items-start gap-1 text-left text-sm font-normal pointer-fine:min-h-6">
      <Plus className="mt-0.5 size-4 shrink-0" aria-hidden />
      Add {label}
    </Button>
  );
}
