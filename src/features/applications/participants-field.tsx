"use client";

import { Plus, X } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { GroupLabel } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PLACEHOLDERS } from "@/features/applications/placeholders";
import {
  PARTICIPANT_MAX_LENGTHS,
  PARTICIPANTS_PER_INTERVIEW_MAX,
  participantOption,
  type Participant,
  type ParticipantInput,
} from "@/lib/applications";

/** One person as the field holds them while typing: `key` tells rows apart, `id` marks someone already on the application. */
export type ParticipantDraft = { key: string; id?: string; role: string; name: string };

/** The field's problem: its message, and the row it's about when it's one person's (from participantsError). */
export type ParticipantsProblem = { message: string; key?: string };

let nextKey = 0;
function newKey() {
  nextKey += 1;
  return `new-${nextKey}`;
}

/** A blank row, for someone new. */
export function blankDraft(): ParticipantDraft {
  return { key: newKey(), role: "", name: "" };
}

/** Saved participants as rows to edit. */
export function draftsOf(participants: Participant[]): ParticipantDraft[] {
  return participants.map((p) => ({ key: p.id, id: p.id, role: p.role, name: p.name ?? "" }));
}

/**
 * What the form sends, with the row each came from: rows left fully blank are dropped, the ends
 * trimmed, and a blank name sent as null.
 */
export function participantInputs(drafts: ParticipantDraft[]): { inputs: ParticipantInput[]; keys: string[] } {
  const filled = drafts.filter((d) => d.role.trim() !== "" || d.name.trim() !== "");
  return {
    inputs: filled.map(({ id, role, name }) => ({ ...(id ? { id } : {}), role: role.trim(), name: name.trim() || null })),
    keys: filled.map((d) => d.key),
  };
}

/**
 * Participants (GLOSSARY.md): who the job seeker meets in an interview, each a role (required) and a
 * name (optional), in rows. "Add someone you’ve met" offers the application's other participants
 * ("Dana Lee · Recruiter"), and Add someone new adds a blank row. Changing someone already on the
 * application changes them on every interview they're in, which the field says under the rows. The
 * label shows a required mark; the form checks there's at least one (participantsError).
 */
export function ParticipantsField({
  id,
  value,
  onChange,
  known,
  problem,
  disabled = false,
}: {
  /** The fieldset's id; each row's inputs are `${id}-<key>-role` and `-name`, the error `${id}-error`. */
  id: string;
  value: ParticipantDraft[];
  onChange: (next: ParticipantDraft[]) => void;
  /** Everyone on the application, to offer those not yet in this interview. */
  known: Participant[];
  problem?: ParticipantsProblem;
  disabled?: boolean;
}) {
  const pickId = useId();
  // Set when someone is picked from the list: focus then goes to their new row, not back to the list's field.
  const pickedRef = useRef(false);
  const chosen = new Set(value.flatMap((d) => (d.id ? [d.id] : [])));
  const offered = known.filter((p) => !chosen.has(p.id));
  const full = value.length >= PARTICIPANTS_PER_INTERVIEW_MAX;
  const errorId = `${id}-error`;

  /** Adds a row and puts focus in it once it's drawn. */
  function add(draft: ParticipantDraft) {
    onChange([...value, draft]);
    requestAnimationFrame(() => document.getElementById(`${id}-${draft.key}-${draft.id ? "name" : "role"}`)?.focus());
  }

  function update(key: string, change: Partial<ParticipantDraft>) {
    onChange(value.map((d) => (d.key === key ? { ...d, ...change } : d)));
  }

  function remove(index: number) {
    const next = value.filter((_, i) => i !== index);
    onChange(next);
    // Focus moves to the row that took its place, or the one before, or Add someone new.
    const target = next[index] ?? next[index - 1];
    requestAnimationFrame(() =>
      (target ? document.getElementById(`${id}-${target.key}-role`) : document.getElementById(`${id}-add`))?.focus(),
    );
  }

  return (
    <fieldset id={id} aria-labelledby={`${id}-label`} aria-describedby={problem ? errorId : undefined} className="m-0 min-w-0 border-0 p-0">
      <GroupLabel id={`${id}-label`} required>
        Who you’re meeting
      </GroupLabel>
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {value.map((draft, index) => {
            const invalid = problem?.key === draft.key;
            const person = draft.name.trim() || draft.role.trim() || `person ${index + 1}`;
            return (
              // Role and Name side by side, or stacked on a phone; Remove beside them, at the bottom.
              <li key={draft.key} className="flex items-end gap-2">
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                  <div className="min-w-0">
                    <Label htmlFor={`${id}-${draft.key}-role`} className="mb-1 text-xs">
                      Role
                    </Label>
                    <Input
                      id={`${id}-${draft.key}-role`}
                      value={draft.role}
                      required
                      disabled={disabled}
                      maxLength={PARTICIPANT_MAX_LENGTHS.role}
                      autoComplete="off"
                      placeholder={PLACEHOLDERS.participant_role}
                      onChange={(e) => update(draft.key, { role: e.target.value })}
                      {...(invalid ? { "aria-invalid": true, "aria-describedby": errorId } : {})}
                    />
                  </div>
                  <div className="min-w-0">
                    <Label htmlFor={`${id}-${draft.key}-name`} className="mb-1 text-xs">
                      Name <span className="font-normal text-body">(optional)</span>
                    </Label>
                    <Input
                      id={`${id}-${draft.key}-name`}
                      value={draft.name}
                      disabled={disabled}
                      maxLength={PARTICIPANT_MAX_LENGTHS.name}
                      autoComplete="off"
                      onChange={(e) => update(draft.key, { name: e.target.value })}
                    />
                  </div>
                </div>
                <Button
                  variant="tertiary"
                  size="sm"
                  className="px-2.5 py-2.5"
                  disabled={disabled}
                  aria-label={`Remove ${person}`}
                  onClick={() => remove(index)}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {value.some((d) => d.id) && (
        <p className="m-0 mt-2 text-xs text-body">Changing someone you’ve met before changes them on every interview they’re in.</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {offered.length > 0 && (
          <>
            <Label htmlFor={pickId} className="sr-only">
              Add someone you’ve met
            </Label>
            <Select
              value=""
              disabled={disabled || full}
              onValueChange={(value) => {
                const person = offered.find((p) => p.id === value);
                if (!person) return;
                pickedRef.current = true;
                add({ key: person.id, id: person.id, role: person.role, name: person.name ?? "" });
              }}
            >
              <SelectTrigger id={pickId} className="w-auto max-w-full">
                <SelectValue placeholder="Add someone you’ve met" />
              </SelectTrigger>
              <SelectContent
                onCloseAutoFocus={(e) => {
                  if (pickedRef.current) e.preventDefault();
                  pickedRef.current = false;
                }}
              >
                {offered.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {participantOption(p)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        <Button id={`${id}-add`} variant="secondary" size="sm" disabled={disabled || full} onClick={() => add(blankDraft())}>
          <Plus className="size-4" aria-hidden />
          {offered.length > 0 ? "Add someone new" : "Add someone"}
        </Button>
      </div>
      <FieldError id={errorId} error={problem?.message} />
    </fieldset>
  );
}

/** The field's problem from what the form would send: participantsError's message, tied to the row it's about. */
export function participantsProblem(error: { message: string; index?: number } | null, keys: string[]): ParticipantsProblem | undefined {
  if (!error) return undefined;
  return { message: error.message, key: error.index === undefined ? undefined : keys[error.index] };
}
