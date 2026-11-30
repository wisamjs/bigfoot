"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createApplicationAction, type CreateApplicationResult } from "@/app/applications/actions";
import { Button, RequiredNote, showToast } from "@/components/ui";
import { useSaveStatus } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";
import { FormAlert, IdentityFields, useDetails } from "@/features/applications/details-fields/details-fields";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { applicationAddedHref, applicationHref } from "@/lib/routes";
import { UnsavedChanges, useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

/** What Add application asks for: the details that name an application (BIG-283). */
const ASKED = ["company", "title"] as const;

/**
 * Add application's form (BIG-283): the company and title, nothing else. The applied date is the
 * job seeker's today, sent and never shown; location, job posting, and salary are added later on the
 * application page. Adding it goes to the applications list with the new row marked, and says so in
 * a toast whose Open opens its page. Leaving with anything typed asks first.
 */
export function NewApplicationForm() {
  return (
    <UnsavedChanges>
      <NewApplicationFields />
    </UnsavedChanges>
  );
}

function NewApplicationFields() {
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
  // Once it's added, the form is on its way out: nothing is lost by leaving.
  const [added, setAdded] = useState(false);
  const filledIn = ASKED.find((name) => details.values[name] !== "");
  useUnsavedChanges(!added && filledIn !== undefined, () => {
    if (filledIn) document.getElementById(`${details.id}-${filledIn}`)?.focus();
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // The submit button is only aria-disabled while saving, so it keeps focus; refuse a second submit here.
    if (tracker.saving) return;
    const fields = {
      // Trimmed; the checks below name a blank one before anything is sent.
      company: details.values.company.trim(),
      title: details.values.title.trim(),
      // The job seeker's today, which the server doesn't know.
      applied_on: todayLocal(),
    };
    if (!details.check(fields, { creating: true })) return;
    void tracker
      .run(() => createApplicationAction(fields))
      .then((result: CreateApplicationResult) => {
        if (!result.ok) details.setFieldErrors(result.fieldErrors ?? {});
        else if ("id" in result) {
          setAdded(true);
          router.push(applicationAddedHref(result.id));
          announceAdded(result.id, fields.company, fields.title);
        }
      });
  }

  return (
    // noValidate: the browser's own bubbles would stop the submit before these checks, which
    // show every problem at once, beside its field, in Bigfoot's words.
    <form onSubmit={submit} noValidate aria-label="New application" className="flex flex-col gap-4">
      <RequiredNote />
      <IdentityFields details={details} />
      <FormAlert message={details.invalid} />
      <AddFormActions tracker={tracker} label="New application" submitText="Add application" place="dialog" />
    </form>
  );
}

/** "Added Northwind Labs", the title under it, and Open, which opens the new application's page. */
function announceAdded(id: string, company: string, title: string) {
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
