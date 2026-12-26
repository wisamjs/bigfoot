"use client";

import { Link, useAppHref, useAppRouter } from "@/components/shared";
import { useState, type FormEvent } from "react";
import { type AddedFromLinkResult, type CreateResult } from "@/app/applications/actions";
import { Button, Field, hintedProps, Input, Separator, showToast } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";
import { FormAlert, IdentityFields, SourceField, useDetails, type Details } from "@/features/applications/details-fields/details-fields";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { APPLICATION_MAX_LENGTHS, type Source } from "@/lib/applications";
import { LINK_OR_DETAILS } from "@/lib/posting-links";
import type { FieldErrors } from "@/lib/validation";
import { applicationAddedHref, applicationHref, postingHref, postingSavedHref } from "@/lib/routes";
import { useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";
import { useAppActions } from "@/features/shell";

/** What Add application asks for: a posting link, or the details that name an application. */
const ASKED = ["posting_url", "company", "title"] as const;

/** What the form adds: an application (Add application), or a posting (Save posting). */
export type Kind = "application" | "posting";

/** Each kind's button: the brand one is the form's submit, so Enter in a field does it too. */
const BUTTON_TEXT: Record<Kind, string> = { application: "Add application", posting: "Save posting" };

/** What was added, for the toast: its company and title may be the posting's. */
type Added = { id: string; company: string; title: string; kind: Kind };

/**
 * With a link, a typed company and title win over the posting's, and still add it if the link gives
 * no posting. Leaving with anything typed asks first, through the nearest `UnsavedChanges`.
 */
export function NewApplicationForm({ saves = "application" }: { saves?: Kind }) {
  const { createApplicationAction, createApplicationFromLinkAction, createPostingAction, createPostingFromLinkAction } = useAppActions();
  const router = useAppRouter();
  const appHref = useAppHref();
  const tracker = useSaveStatus();
  const details = useDetails({
    company: "",
    title: "",
    applied_on: "",
    source: "posting",
    closed_on: "",
    outcome_note: "",
    location: "",
    office_days: "",
    salary: "",
    posting_url: "",
  });
  // What the add in flight does, for the save status: reads a posting, adds an application, or saves a posting.
  const [adding, setAdding] = useState<{ reading: boolean; kind: Kind }>({ reading: false, kind: "application" });
  // Once it's added, the form is on its way out: nothing is lost by leaving.
  const [added, setAdded] = useState(false);
  const otherKind: Kind = saves === "posting" ? "application" : "posting";
  const filledIn = ASKED.find((name) => details.values[name] !== "");
  useUnsavedChanges(!added && filledIn !== undefined, () => {
    if (filledIn) document.getElementById(`${details.id}-${filledIn}`)?.focus();
  });

  function done(result: Added) {
    setAdded(true);
    router.push(result.kind === "posting" ? postingSavedHref(result.id) : applicationAddedHref(result.id));
    announceAdded(result, appHref(result.kind === "posting" ? postingHref(result.id) : applicationHref(result.id)));
  }

  /**
   * Shows what's wrong with adding from the link, each beside its field, and focuses the first, which
   * reads it out. Not again in the FormAlert: a link's error is long, and says what to do next.
   */
  function showLinkErrors(errors: FieldErrors) {
    details.setFieldErrors(errors);
    const first = ASKED.find((name) => errors[name]);
    if (first) document.getElementById(`${details.id}-${first}`)?.focus();
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    add(saves);
  }

  /** Adds an application applied today (Add application), or saves a posting (Save posting). */
  function add(kind: Kind) {
    // Both buttons are only aria-disabled while saving, so they keep focus; refuse a second add here.
    if (tracker.saving) return;
    // Trimmed; the checks below name a blank one before anything is sent.
    const link = details.values.posting_url.trim();
    const company = details.values.company.trim();
    const title = details.values.title.trim();
    // An application is applied on the job seeker's today, which the server doesn't know.
    const appliedOn = todayLocal();
    const source = details.values.source as Source;

    if (link) {
      setAdding({ reading: true, kind });
      const fields = { posting_url: link, ...(company && { company }), ...(title && { title }) };
      void tracker
        .run(() =>
          kind === "posting"
            ? createPostingFromLinkAction(fields)
            : createApplicationFromLinkAction({ ...fields, applied_on: appliedOn, source }),
        )
        .then((result: AddedFromLinkResult) => {
          if (!result.ok) showLinkErrors(result.fieldErrors ?? {});
          else if ("id" in result) done({ ...result, kind });
        });
      return;
    }
    if (!company && !title) {
      showLinkErrors({ posting_url: LINK_OR_DETAILS });
      return;
    }
    // Company and title are checked the same way for either.
    if (!details.check({ company, title }, { creating: true })) return;
    setAdding({ reading: false, kind });
    void tracker
      .run(() =>
        kind === "posting"
          ? createPostingAction({ company, title })
          : createApplicationAction({ company, title, applied_on: appliedOn, source }),
      )
      .then((result: CreateResult) => {
        if (!result.ok) details.setFieldErrors(result.fieldErrors ?? {});
        else if ("id" in result) done({ id: result.id, company, title, kind });
      });
  }

  return (
    // noValidate: the browser's own bubbles would stop the submit before these checks, which
    // show every problem at once, beside its field, in Bigfoot's words.
    <form onSubmit={submit} noValidate aria-label="New application" className="flex flex-col gap-4">
      <PostingLinkField details={details} />
      <Separator label="or" />
      <IdentityFields details={details} required={false} />
      {/* Only an application has a source; a posting gets one when it's marked applied. */}
      {saves === "application" && <SourceField details={details} />}
      <FormAlert message={details.invalid} />
      <AddFormActions
        tracker={tracker}
        label="New application"
        submitText={BUTTON_TEXT[saves]}
        otherAdd={{ text: BUTTON_TEXT[otherKind], onClick: () => add(otherKind) }}
        place="dialog"
        savingText={savingText(adding)}
        failureShown={Boolean(details.fieldErrors.posting_url)}
      />
    </form>
  );
}

/**
 * The posting link, with a hint that says which boards Bigfoot reads. Why a link gave no
 * posting takes the hint's place.
 */
function PostingLinkField({ details }: { details: Details }) {
  const id = `${details.id}-posting_url`;
  const error = details.fieldErrors.posting_url;
  return (
    <Field id={id} label="Posting link" error={error} hint="From Ashby or Greenhouse. Bigfoot fills in the company, title, and location.">
      <Input
        id={id}
        type="url"
        inputMode="url"
        autoComplete="off"
        value={details.values.posting_url}
        onChange={(e) => details.set("posting_url", e.target.value)}
        maxLength={APPLICATION_MAX_LENGTHS.posting_url}
        placeholder="https://jobs.ashbyhq.com/northwind/…"
        {...hintedProps(id, error)}
      />
    </Field>
  );
}

/** What the save status says while adding: reading a posting takes longest, so it says so first. */
function savingText({ reading, kind }: { reading: boolean; kind: Kind }) {
  if (reading) return "Reading the posting…";
  return kind === "posting" ? "Saving…" : "Adding…";
}

/**
 * The toast for an added application or a saved posting, whose Open opens its page at `href`,
 * worked out where the Demo's base path is known: the toast draws outside it.
 */
function announceAdded({ company, title, kind }: Added, href: string) {
  showToast({
    title: `${kind === "posting" ? "Saved" : "Added"} ${company}`,
    description: title,
    action: (
      <Button asChild variant="secondary" size="sm">
        <Link href={href}>
          Open<span className="sr-only"> {company}</span>
        </Link>
      </Button>
    ),
  });
}
