"""Allowed values for an application and its interviews (GLOSSARY.md).

Mirrors the check constraints in supabase/migrations and the labels in src/lib/applications.ts.
"""

from datetime import date, datetime
from typing import Literal

# A posting the job seeker hasn't applied to isn't an application, so it has no status (docs/adr/0012).
Status = Literal["active", "closed"]

# Location: how often the role is in the office. Hybrid can say how many days a week.
Location = Literal["in_office", "remote", "hybrid"]
OFFICE_DAYS_MIN = 1
OFFICE_DAYS_MAX = 4

# Outcome (GLOSSARY.md): what a Closed application got. Required when it is Closed, and only then.
Outcome = Literal["offer", "no_offer"]

# Cause (GLOSSARY.md): why a Closed application closed, optional. Accepted and Declined offer go with an Offer, and
# the rest with No offer.
Cause = Literal[
    "rejected",
    "position_filled",
    "no_open_position",
    "no_response",
    "withdrawn",
    "accepted",
    "declined_offer",
    "not_the_right_fit",
]
OFFER_CAUSES = frozenset({"accepted", "declined_offer"})

# Source (GLOSSARY.md): how the job seeker came to apply. Every application has one, `posting` unless they say
# otherwise.
Source = Literal["posting", "referral", "recruiter", "cold_contact", "other"]

# Interview category (GLOSSARY.md, docs/adr/0007): what an interview assesses. Fixed, so a
# takeaway for next time can match across applications on it.
InterviewCategory = Literal[
    "recruiter",
    "hiring_manager",
    "technical",
    "system_design",
    "project_deep_dive",
    "people_management",
    "project_delivery",
    "collaboration",
    "culture",
    "decision_maker",
]
# Interview title: the job seeker's own name for an interview, required.
INTERVIEW_TITLE_MAX_LENGTH = 200

# Participants (GLOSSARY.md): the people from the company a job seeker meets in an interview. A
# role is required and a name is optional; an interview has at least one when it is added or edited.
PARTICIPANT_ROLE_MAX_LENGTH = 200
PARTICIPANT_NAME_MAX_LENGTH = 200
PARTICIPANTS_PER_INTERVIEW_MAX = 20

# Interview notes are three plain-text fields. What they asked and how it went are generous enough
# that nobody writing by hand reaches them; takeaway for next time is one short line.
WHAT_THEY_ASKED_MAX_LENGTH = 20_000
HOW_IT_WENT_MAX_LENGTH = 20_000
TAKEAWAY_MAX_LENGTH = 500
# Prep notes are the same sort of text as how it went, with the same limit.
INTERVIEW_PREP_NOTES_MAX_LENGTH = 20_000

# The longest text each application field stores, in characters. Generous for anything typed or
# pasted by hand; they stop a script from storing megabytes per row.
COMPANY_MAX_LENGTH = 200
TITLE_MAX_LENGTH = 200
SALARY_MAX_LENGTH = 100
POSTING_URL_MAX_LENGTH = 2_048
# The outcome note: what the company said when the application ended, a few sentences at most.
OUTCOME_NOTE_MAX_LENGTH = 2_000

# The most a job seeker can have, so one account can't fill the database: far more than a job
# search needs.
APPLICATIONS_MAX = 1_000
POSTINGS_MAX = 1_000
INTERVIEWS_PER_APPLICATION_MAX = 50


def is_completed(at: datetime | None, cancelled: bool, now: datetime) -> bool:
    """Completed means the date is in the past; an Unscheduled interview (no date) never is (docs/adr/0009), nor is
    a Cancelled one, whatever its date (docs/adr/0014)."""
    return not cancelled and at is not None and at <= now


def waiting_since(dates: list[datetime | None], applied_on: date) -> datetime | date:
    """When the wait began: the last of these dates (the completed interviews'), or the applied date when there is
    none."""
    return max((at for at in dates if at is not None), default=applied_on)
