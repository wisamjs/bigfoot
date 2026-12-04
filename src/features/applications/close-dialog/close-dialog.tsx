"use client";

import { useId, useState, useTransition } from "react";
import {
  Button,
  DateTimePicker,
  type DateAndTime,
  Field,
  FieldError,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SheetModal,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui";
import type { SaveResult } from "@/hooks/use-save-status";
import { InterviewDayTime } from "@/features/applications/application-when/application-when";
import {
  causeGroupsFor,
  closeChanges,
  startingEnding,
  withOutcome,
  type Ending,
} from "@/features/applications/close-changes/close-changes";
import { fromLocalInput, todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { PLACEHOLDERS } from "@/features/applications/placeholders/placeholders";
import {
  APPLICATION_MAX_LENGTHS,
  CAUSE_OPTIONS,
  CANCELLED,
  interviewsToAsk,
  OUTCOME_OPTIONS,
  OUTCOMES,
  roundTitle,
  roundNumber,
  type Application,
  type ApplicationChanges,
  type Cause,
  type Interview,
  type InterviewAnswer,
  type Outcome,
} from "@/lib/applications";
import { DATE_TBD } from "@/lib/format";
import { happenedError } from "@/lib/validation";

/** The cause Select's value for no cause: Radix keeps the empty string for its placeholder. */
const NO_CAUSE = "none";

/**
 * One row's choice: Cancelled, which keeps its date; Happened, with when; or, for one still dated
 * after now, Still on, which keeps it Scheduled. Every row starts on Cancelled.
 */
type Choice = "cancelled" | "happened" | "still_on";

type Answer = { choice: Choice; when: DateAndTime };

const NOT_YET: Answer = { choice: "cancelled", when: { date: "", time: "" } };

/** Each choice's label, in the order a row shows them: Cancelled first, where every row starts. */
const CHOICES: Record<Choice, string> = { cancelled: CANCELLED, happened: "Happened", still_on: "Still on" };

/**
 * The Close dialog (GLOSSARY.md). It starts on No offer (or `cause` and its outcome), and every interview
 * row on Cancelled, so one click closes. Everything saves in one request, and no interview loses its date.
 */
export function CloseDialog({
  app,
  cause,
  open,
  onConfirm,
  onClose,
}: {
  app: Application;
  cause?: Cause;
  open: boolean;
  onConfirm: (changes: ApplicationChanges) => Promise<SaveResult>;
  onClose: () => void;
}) {
  const closed = app.status === "closed";
  return (
    <SheetModal open={open} onClose={onClose} title={closed ? "Edit outcome" : "Close application"}>
      {/* Mounted only while open, so each time it opens it starts from the application as saved. */}
      {open && <CloseForm app={app} cause={cause} onConfirm={onConfirm} onClose={onClose} />}
    </SheetModal>
  );
}

function CloseForm({
  app,
  cause,
  onConfirm,
  onClose,
}: {
  app: Application;
  cause: Cause | undefined;
  onConfirm: (changes: ApplicationChanges) => Promise<SaveResult>;
  onClose: () => void;
}) {
  const id = useId();
  const closing = app.status !== "closed";
  // Which interviews are dated after now is worked out as it opens; the server checks it again.
  const [interviews] = useState(() => interviewsToAsk(app, new Date()));
  const [ending, setEnding] = useState<Ending>(() => startingEnding(app, cause));
  const set = (changes: Partial<Ending>) => setEnding((prev) => ({ ...prev, ...changes }));
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const answerOf = (interview: Interview) => answers[interview.id] ?? NOT_YET;

  function answer(interview: Interview, next: Partial<Answer>) {
    setAnswers((prev) => ({ ...prev, [interview.id]: { ...answerOf(interview), ...next } }));
    setProblems((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== interview.id)));
  }

  function save() {
    const now = new Date();
    const checked = interviews.map((interview) => ({ interview, ...answerToSend(interview, answerOf(interview), app.applied_on, now) }));
    const found = Object.fromEntries(checked.flatMap(({ interview, problem }) => (problem ? [[interview.id, problem]] : [])));
    setProblems(found);
    const first = interviews.find((i) => found[i.id]);
    if (first) {
      document.getElementById(`${id}-${first.id}-at`)?.focus();
      return;
    }
    const answers = checked.flatMap(({ answer }) => (answer ? [answer] : []));
    const changes = closeChanges(app, ending, answers, todayLocal());
    startTransition(async () => {
      const result = await onConfirm(changes);
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:max-h-[55vh] sm:overflow-y-auto">
        <Field id={`${id}-outcome`} label="Outcome">
          <ToggleGroup
            type="single"
            id={`${id}-outcome`}
            aria-labelledby={`${id}-outcome-label`}
            // Its items are radios: one outcome, always.
            role="radiogroup"
            className="w-full *:flex-1"
            value={ending.outcome}
            // Picking the chosen one again leaves it chosen: a Closed application always has an outcome.
            onValueChange={(value) => value && setEnding((prev) => withOutcome(prev, value as Outcome))}
            disabled={isPending}
          >
            {/* No offer first: where it starts. */}
            {OUTCOMES.toReversed().map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {OUTCOME_OPTIONS[value].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <Field id={`${id}-cause`} label="Cause" hint="Optional: why it closed.">
          <Select
            value={ending.cause ?? NO_CAUSE}
            onValueChange={(value) => set({ cause: value === NO_CAUSE ? null : (value as Cause) })}
            disabled={isPending}
          >
            <SelectTrigger id={`${id}-cause`} aria-describedby={`${id}-cause-hint`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_CAUSE}>None</SelectItem>
              {causeGroupsFor(ending.outcome).map((group) => (
                <SelectGroup key={group.label}>
                  <SelectSeparator />
                  <SelectLabel>{group.label}</SelectLabel>
                  {group.causes.map((value) => (
                    <SelectItem key={value} value={value}>
                      {CAUSE_OPTIONS[value].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id={`${id}-outcome_note`} label="Outcome note">
          <Textarea
            id={`${id}-outcome_note`}
            value={ending.note}
            rows={2}
            maxLength={APPLICATION_MAX_LENGTHS.outcome_note}
            placeholder={PLACEHOLDERS.outcome_note}
            onChange={(e) => set({ note: e.target.value })}
            disabled={isPending}
            className="max-h-40"
          />
        </Field>
        {interviews.length > 0 && (
          <section aria-labelledby={`${id}-interviews`} className="flex flex-col gap-4 border-t border-line pt-4">
            <div>
              <h3 id={`${id}-interviews`} className="m-0 text-base font-bold text-heading">
                What became of these interviews?
              </h3>
              <p className="m-0 mt-1 type-body text-body">
                A cancelled interview keeps its date, marked “{CANCELLED}”, and still counts as a round you reached.
              </p>
            </div>
            <ul className="m-0 flex list-none flex-col gap-5 p-0">
              {interviews.map((interview) => (
                <Question
                  key={interview.id}
                  id={`${id}-${interview.id}`}
                  round={roundNumber(app, interview)}
                  interview={interview}
                  answer={answerOf(interview)}
                  problem={problems[interview.id]}
                  disabled={isPending}
                  onAnswer={(next) => answer(interview, next)}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-fg-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3 border-t border-line pt-4">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={isPending}>
          {isPending ? "Saving…" : closing ? "Close application" : "Save"}
        </Button>
      </div>
    </div>
  );
}

/**
 * What one answer sends, or its problem if it can't be sent. Cancelled keeps the date, and Still on
 * sends the date the interview has. Happened needs when, in the past and not before the applied date.
 */
function answerToSend(
  interview: Interview,
  { choice, when }: Answer,
  appliedOn: string,
  now: Date,
): { answer: InterviewAnswer; problem?: never } | { problem: string; answer?: never } {
  if (choice === "cancelled") return { answer: { id: interview.id, cancelled: true } };
  if (choice === "still_on" && interview.at !== null) return { answer: { id: interview.id, at: interview.at } };
  const at = when.date && when.time ? fromLocalInput(`${when.date}T${when.time}`) : null;
  const problem = happenedError(at, appliedOn, now);
  if (problem !== null || at === null) return { problem: problem ?? "Enter when it happened." };
  return { answer: { id: interview.id, at } };
}

/** One interview's row; Happened opens its date and time. Still on is only for one with a date. */
function Question({
  id,
  round,
  interview,
  answer,
  problem,
  disabled,
  onAnswer,
}: {
  id: string;
  round: number;
  interview: Interview;
  answer: Answer;
  problem: string | undefined;
  disabled: boolean;
  onAnswer: (next: Partial<Answer>) => void;
}) {
  const choices = Object.keys(CHOICES).filter((choice) => choice !== "still_on" || interview.at !== null) as Choice[];
  return (
    <li aria-labelledby={`${id}-title`} className="flex flex-col gap-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p id={`${id}-title`} className="m-0 text-base font-bold break-words text-heading">
          {roundTitle(round, interview.title)}
        </p>
        <p className="m-0 mt-0.5 text-sm text-body">{interview.at === null ? DATE_TBD : <InterviewDayTime at={interview.at} />}</p>
      </div>
      <ToggleGroup
        type="single"
        // Its items are radios: one answer per row, named by the row's title.
        role="radiogroup"
        aria-labelledby={`${id}-title`}
        value={answer.choice}
        // Picking the chosen one again leaves it chosen: a row always has an answer.
        onValueChange={(value) => value && onAnswer({ choice: value as Choice })}
        disabled={disabled}
        // Three choices share a 320 px row, each as wide as its label needs.
        className="flex-wrap"
      >
        {choices.map((choice) => (
          <ToggleGroupItem key={choice} value={choice}>
            {CHOICES[choice]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {answer.choice === "happened" && (
        <fieldset aria-labelledby={`${id}-when`} className="m-0 min-w-0 border-0 p-0">
          <span id={`${id}-when`} className="mb-2 block text-sm font-medium text-heading">
            When did it happen?
          </span>
          <DateTimePicker
            id={`${id}-at`}
            dateLabel="Date"
            timeLabel="Time"
            value=""
            disabled={disabled}
            onInput={(when) => onAnswer({ when })}
            invalid={problem ? { date: true, time: true } : undefined}
            aria-describedby={`${id}-error`}
          />
          <FieldError id={`${id}-error`} error={problem} />
        </fieldset>
      )}
    </li>
  );
}
