import type { Application, Interview, Posting } from "@/lib/applications";
import type { UsualWait } from "@/lib/reports";

// Builders for test applications and interviews: an Active, Waiting application with no
// interviews unless overridden. An interview is completed, on a past date, unless overridden.

export function interview(id: string, overrides: Partial<Interview> = {}): Interview {
  return {
    id,
    application_id: "a",
    category: "technical",
    title: "Technical",
    at: "2026-11-01T15:00:00Z",
    cancelled: false,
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

/** A posting: a role saved to apply to, with no applied date, status, or interviews. */
export function posting(id: string, overrides: Partial<Omit<Posting, "id">> = {}): Posting {
  return {
    id,
    company: id,
    title: "Engineer",
    posting_url: null,
    location: null,
    office_days: null,
    salary: null,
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
    source: "posting",
    status: "active",
    outcome: null,
    cause: null,
    closed_on: null,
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

/** The usual wait of a job seeker with fewer than 5 heard back: 14 days to a first reply. */
export const NO_HISTORY: UsualWait = { firstReply: 14, fromHistory: false, betweenRounds: null };
