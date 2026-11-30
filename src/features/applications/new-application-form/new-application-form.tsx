"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  createApplicationAction,
  createApplicationFromPostingAction,
  type AddedFromPostingResult,
  type CreateApplicationResult,
} from "@/app/applications/actions";
import { Button, Field, hintedProps, Input, Separator, showToast } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";
import { FormAlert, IdentityFields, useDetails, type Details } from "@/features/applications/details-fields/details-fields";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { APPLICATION_MAX_LENGTHS } from "@/lib/applications";
import { LINK_OR_DETAILS } from "@/lib/postings";
import type { FieldErrors } from "@/lib/validation";
import { applicationAddedHref, applicationHref } from "@/lib/routes";
import { useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

/** What Add application asks for: a job posting link (BIG-284), or the details that name an application (BIG-283). */
const ASKED = ["posting_url", "company", "title"] as const;

/** The new application, for the toast: its company and title may be the job posting's. */
type Added = { id: string; company: string; title: string };

/**
 * Add application's form: a job posting link on Ashby or Greenhouse, from which Bigfoot reads the
 * company, title, location, and salary (BIG-284), or the company and title (BIG-283). With a link,
 * a typed company and title win over the posting's, and still add the application if the link gives
 * no posting. The applied date is the job seeker's today, sent and never shown. Adding it goes to the
 * applications list with the new row marked, and says so in a toast whose Open opens its page.
 * Leaving with anything typed asks first, through the nearest `UnsavedChanges` (AddApplicationDialog's).
 */
export function NewApplicationForm() {
  const router = useRouter();
  const tracker = useSaveStatus();
  const details = useDetails({
    company: "",
    title: "",
    applied_on: "",
    done_on: "",
    outcome_note: "",
    location: "",
    office_days: "",
    salary: "",
    posting_url: "",
  });
  // Whether the add in flight reads a job posting, for the save status.
  const [reading, setReading] = useState(false);
  // Once it's added, the form is on its way out: nothing is lost by leaving.
  const [added, setAdded] = useState(false);
  const filledIn = ASKED.find((name) => details.values[name] !== "");
  useUnsavedChanges(!added && filledIn !== undefined, () => {
    if (filledIn) document.getElementById(`${details.id}-${filledIn}`)?.focus();
  });

  function done(result: Added) {
    setAdded(true);
    router.push(applicationAddedHref(result.id));
    announceAdded(result);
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
    // The submit button is only aria-disabled while saving, so it keeps focus; refuse a second submit here.
    if (tracker.saving) return;
    // Trimmed; the checks below name a blank one before anything is sent.
    const link = details.values.posting_url.trim();
    const company = details.values.company.trim();
    const title = details.values.title.trim();
    // The job seeker's today, which the server doesn't know.
    const applied_on = todayLocal();

    if (link) {
      setReading(true);
      const fields = { posting_url: link, applied_on, ...(company && { company }), ...(title && { title }) };
      void tracker
        .run(() => createApplicationFromPostingAction(fields))
        .then((result: AddedFromPostingResult) => {
          if (!result.ok) showLinkErrors(result.fieldErrors ?? {});
          else if ("id" in result) done(result);
        });
      return;
    }
    if (!company && !title) {
      showLinkErrors({ posting_url: LINK_OR_DETAILS });
      return;
    }
    const fields = { company, title, applied_on };
    if (!details.check(fields, { creating: true })) return;
    setReading(false);
    void tracker
      .run(() => createApplicationAction(fields))
      .then((result: CreateApplicationResult) => {
        if (!result.ok) details.setFieldErrors(result.fieldErrors ?? {});
        else if ("id" in result) done({ id: result.id, company, title });
      });
  }

  return (
    // noValidate: the browser's own bubbles would stop the submit before these checks, which
    // show every problem at once, beside its field, in Bigfoot's words.
    <form onSubmit={submit} noValidate aria-label="New application" className="flex flex-col gap-4">
      <PostingLinkField details={details} />
      <Separator label="or" />
      <IdentityFields details={details} required={false} />
      <FormAlert message={details.invalid} />
      <AddFormActions
        tracker={tracker}
        label="New application"
        submitText="Add application"
        place="dialog"
        savingText={reading ? "Reading the job posting…" : "Adding…"}
        failureShown={Boolean(details.fieldErrors.posting_url)}
      />
    </form>
  );
}

/**
 * The job posting's link (BIG-284), with a hint that says which boards Bigfoot reads. Why a link gave
 * no posting takes the hint's place.
 */
function PostingLinkField({ details }: { details: Details }) {
  const id = `${details.id}-posting_url`;
  const error = details.fieldErrors.posting_url;
  return (
    <Field
      id={id}
      label="Job posting link"
      error={error}
      hint="From Ashby or Greenhouse. Bigfoot fills in the company, title, and location."
    >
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

/** "Added Northwind Labs", the title under it, and Open, which opens the new application's page. */
function announceAdded({ id, company, title }: Added) {
  showToast({
    title: `Added ${company}`,
    description: title,
    action: (
      <Button asChild variant="secondary" size="sm">
        <Link href={applicationHref(id)}>
          Open<span className="sr-only"> {company}</span>
        </Link>
      </Button>
    ),
  });
}
