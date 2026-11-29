"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createApplicationAction, type CreateApplicationResult } from "@/app/applications/actions";
import { RequiredNote } from "@/components/ui";
import { useIsClient } from "@/hooks/use-is-client";
import { useSaveStatus } from "@/hooks/use-save-status";
import { AddFormActions } from "@/features/applications/add-form-actions/add-form-actions";
import {
  apiValue,
  DETAIL_FIELDS,
  DetailsFields,
  DONE_FIELDS,
  FormAlert,
  useDetails,
} from "@/features/applications/details-fields/details-fields";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { applicationHref } from "@/lib/routes";
import { UnsavedChanges, useUnsavedChanges } from "@/features/applications/unsaved-changes/unsaved-changes";

/**
 * The details of an application that doesn't exist yet, on the Add application page. Applied
 * starts at today. Adding it creates the application and opens its page. Leaving with any detail
 * filled in asks first.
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
  const typed = useDetails({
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
  // Today is the viewer's, which the server doesn't know: until hydration, Applied shows no date.
  const isClient = useIsClient();
  const values = {
    ...typed.values,
    applied_on: typed.values.applied_on || (isClient ? todayLocal() : ""),
  };
  const details = { ...typed, values };
  // Once it's added, the page is on its way to the new application: nothing is lost by leaving.
  const [added, setAdded] = useState(false);
  const filledIn = DETAIL_FIELDS.find((name) => typed.values[name] !== "");
  useUnsavedChanges(!added && filledIn !== undefined, () => {
    if (filledIn) document.getElementById(`${typed.id}-${filledIn}`)?.focus();
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // The submit button is only aria-disabled while saving, so it keeps focus; refuse a second submit here.
    if (tracker.saving) return;
    // Salary is the application page's to fill in, not this form's (BIG-163), and a new
    // application is In progress, with no done date or outcome note.
    const fields = Object.fromEntries(
      DETAIL_FIELDS.filter((name) => name !== "salary" && !DONE_FIELDS.has(name)).map((name) => [name, apiValue(name, values[name])]),
    );
    if (!details.check(fields, { creating: true })) return;
    void tracker
      .run(() => createApplicationAction(fields))
      .then((result: CreateApplicationResult) => {
        if (!result.ok) details.setFieldErrors(result.fieldErrors ?? {});
        else if ("id" in result) {
          setAdded(true);
          router.push(applicationHref(result.id, { added: true }));
        }
      });
  }

  return (
    // noValidate: the browser's own bubbles would stop the submit before these checks, which
    // show every problem at once, beside its field, in Bigfoot's words.
    <form onSubmit={submit} noValidate aria-label="New application" className="flex flex-col gap-4">
      <RequiredNote />
      <DetailsFields details={details} />
      <FormAlert message={details.invalid} />
      <AddFormActions tracker={tracker} label="New application" submitText="Add application" />
    </form>
  );
}
