import type { Application, Interview, ShortlistedApplication } from "@/lib/applications";

// Builders for test applications and interviews: an In progress, Waiting application with no
// interviews unless overridden. An interview is completed, on a past date, unless overridden.

export function interview(id: string, overrides: Partial<Interview> = {}): Interview {
  return {
    id,
    application_id: "a",
    category: "technical",
    title: "Technical",
    at: "2026-11-01T15:00:00Z",
    what_they_asked: null,
    how_it_went: null,
    takeaway: null,
    prep_notes: null,
    participants: [],
    completed: true,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

/** A Shortlisted application (BIG-285): no applied date, outcome, or interviews. */
export function shortlisted(
  id: string,
  overrides: Partial<
    Pick<ShortlistedApplication, "company" | "title" | "posting_url" | "location" | "office_days" | "salary" | "is_sample" | "created_at">
  > = {},
): ShortlistedApplication {
  return {
    id,
    company: id,
    title: "Engineer",
    posting_url: null,
    location: null,
    office_days: null,
    salary: null,
    applied_on: null,
    status: "shortlisted",
    outcome: null,
    done_on: null,
    outcome_note: null,
    interviews: [],
    is_waiting: false,
    waiting_since: null,
    is_sample: false,
    created_at: "2026-11-25T17:00:00Z",
    updated_at: "2026-11-25T17:00:00Z",
    ...overrides,
  };
}

export function application(id: string, overrides: Partial<Application> = {}): Application {
  return {
    id,
    company: id,
    title: "Engineer",
    posting_url: null,
    location: null,
    office_days: null,
    salary: null,
    applied_on: "2026-11-01",
    status: "in_progress",
    outcome: null,
    done_on: null,
    outcome_note: null,
    interviews: [],
    is_waiting: true,
    waiting_since: "2026-11-01",
    is_sample: false,
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}
