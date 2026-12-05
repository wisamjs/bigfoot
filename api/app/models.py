"""The API's request and response models, and the text rules they share."""

import re
import unicodedata
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import Path
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, model_validator

from app.auth import ACCESS_TOKEN_PREFIX
from app.domain import (
    COMPANY_MAX_LENGTH,
    HOW_IT_WENT_MAX_LENGTH,
    INTERVIEW_PREP_NOTES_MAX_LENGTH,
    INTERVIEW_TITLE_MAX_LENGTH,
    INTERVIEWS_PER_APPLICATION_MAX,
    OFFER_CAUSES,
    OFFICE_DAYS_MAX,
    OFFICE_DAYS_MIN,
    OUTCOME_NOTE_MAX_LENGTH,
    PARTICIPANT_NAME_MAX_LENGTH,
    PARTICIPANT_ROLE_MAX_LENGTH,
    PARTICIPANTS_PER_INTERVIEW_MAX,
    POSTING_URL_MAX_LENGTH,
    SALARY_MAX_LENGTH,
    TAKEAWAY_MAX_LENGTH,
    TITLE_MAX_LENGTH,
    WHAT_THEY_ASKED_MAX_LENGTH,
    Cause,
    InterviewCategory,
    Location,
    Outcome,
    Source,
    Status,
)
from app.job_boards import Board, Reason

ACCESS_TOKEN_NAME_MAX = 100  # also a check constraint on access_tokens.name
SHARE_LINK_LABEL_MAX = 100  # also a check constraint on share_links.label
SHARED_BY_MAX = 200  # also a check constraint on share_links.shared_by
PASSCODE_MIN_LENGTH = 8
PASSCODE_MAX_LENGTH = 128
SHARE_LINKS_MAX = 10
EXAMPLE_PASSCODE = "maple-river-42"
URL_PATTERN = re.compile(r"^https?://\S+$", re.IGNORECASE)


def _required_text(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("must not be blank")
    return value


def _optional_text(value: str | None) -> str | None:
    value = value.strip() if value is not None else None
    return value or None


def _posting_url(value: str | None) -> str | None:
    value = _optional_text(value)
    if value is not None and not URL_PATTERN.match(value):
        raise ValueError("must be an http(s) URL")
    return value


# Bidirectional controls make text display in a different order than it is stored.
BIDI_CONTROLS = frozenset("\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")


def _is_control(char: str) -> bool:
    return char in BIDI_CONTROLS or unicodedata.category(char) == "Cc"


def _no_control_characters(value: str) -> str:
    """Rejects control characters, including bidirectional ones, so a name shows as it is stored."""
    if any(_is_control(char) for char in value):
        raise ValueError("must not contain control characters")
    return value


def _one_line(value: str | None) -> str | None:
    """Strips control characters, line breaks and bidirectional ones included, from one line of text."""
    return None if value is None else "".join(char for char in value if not _is_control(char))


def _lines(value: str | None) -> str | None:
    """Strips control characters from text of several lines, keeping its line breaks and tabs. A
    bidirectional control is kept: right-to-left writing uses them, and notes are never a name."""
    if value is None:
        return None
    value = value.replace("\r\n", "\n")
    return "".join(char for char in value if char in "\n\t" or unicodedata.category(char) != "Cc")


# Anything a browser would read as a tag, broader than what Markdown reads as HTML, so a tag Markdown leaves as text
# can't run where the notes are ever shown as HTML. A comment ends at its first `>`: matching on to `-->` would make
# text of many unclosed `<!--` slow to clean. A backslash before `<` keeps it text.
RAW_HTML = re.compile(r"(?<!\\)<[A-Za-z/!?][^>]*>")
# The only HTML notes' Markdown keeps, as src/components/ui/markdown-view/markdown.ts reads it.
UNDERLINE_TAG = re.compile(r"</?u>", re.IGNORECASE)


def _allowed_html(value: str | None) -> str | None:
    """The allowlist sanitizer for Markdown notes: removes every piece of HTML but `<u>` and `</u>`,
    and leaves all other text as written. Again until nothing changes, since removing one tag can
    join the text around it into another ("<<b>script>")."""
    while value is not None:
        cleaned = RAW_HTML.sub(lambda match: match[0] if UNDERLINE_TAG.fullmatch(match[0]) else "", value)
        if cleaned == value:
            break
        value = cleaned
    return value


def _not_blank(value: str) -> str:
    """Rejects text that is only whitespace, without trimming it: a passcode is kept exactly as sent."""
    if not value.strip():
        raise ValueError("must not be blank")
    return value


RequiredText = Annotated[str, AfterValidator(_required_text)]
# Lengths are checked as sent, before control characters are stripped and the ends trimmed. The
# database checks them too. Text is otherwise stored as written: whatever shows it escapes it
# (CODING_STANDARDS.md), and only the Markdown notes lose HTML, to the allowlist.
Company = Annotated[
    str, Field(max_length=COMPANY_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_required_text)
]
Title = Annotated[str, Field(max_length=TITLE_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_required_text)]
InterviewTitle = Annotated[
    str, Field(max_length=INTERVIEW_TITLE_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_required_text)
]
OfficeDays = Annotated[int, Field(ge=OFFICE_DAYS_MIN, le=OFFICE_DAYS_MAX)]
Salary = Annotated[
    str | None, Field(max_length=SALARY_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_optional_text)
]
PostingUrl = Annotated[
    str | None, Field(max_length=POSTING_URL_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_posting_url)
]
WhatTheyAsked = Annotated[
    str | None, Field(max_length=WHAT_THEY_ASKED_MAX_LENGTH), AfterValidator(_lines), AfterValidator(_optional_text)
]
HowItWent = Annotated[
    str | None,
    Field(max_length=HOW_IT_WENT_MAX_LENGTH),
    AfterValidator(_lines),
    AfterValidator(_allowed_html),
    AfterValidator(_optional_text),
]
Takeaway = Annotated[
    str | None, Field(max_length=TAKEAWAY_MAX_LENGTH), AfterValidator(_lines), AfterValidator(_optional_text)
]
PrepNotes = Annotated[
    str | None,
    Field(max_length=INTERVIEW_PREP_NOTES_MAX_LENGTH),
    AfterValidator(_lines),
    AfterValidator(_allowed_html),
    AfterValidator(_optional_text),
]
ParticipantRole = Annotated[
    str,
    Field(max_length=PARTICIPANT_ROLE_MAX_LENGTH),
    AfterValidator(_required_text),
    AfterValidator(_no_control_characters),
]
ParticipantName = Annotated[
    str | None,
    Field(max_length=PARTICIPANT_NAME_MAX_LENGTH),
    AfterValidator(_optional_text),
    AfterValidator(lambda value: value if value is None else _no_control_characters(value)),
]
OutcomeNote = Annotated[
    str | None, Field(max_length=OUTCOME_NOTE_MAX_LENGTH), AfterValidator(_lines), AfterValidator(_optional_text)
]


def _has_a_time(value: Any) -> Any:
    """Refuses a date with no time, which Pydantic would otherwise read as midnight: no time is assumed."""
    if isinstance(value, str) and re.fullmatch(r"\s*\d{4}-\d{2}-\d{2}\s*", value):
        raise ValueError("needs a time as well as a date")
    return value


# A Scheduled interview has a date and time together; an Unscheduled one has neither (docs/adr/0009).
InterviewAt = Annotated[datetime, BeforeValidator(_has_a_time)]

UNSCHEDULED_ON_CLOSED = "A Closed application's interview needs a date in the past (at), unless it is cancelled."
FUTURE_ON_CLOSED = "A Closed application's interview can only be given a date in the past."


def check_closed_interview(status: str, at: datetime | None, cancelled: bool, now: datetime) -> None:
    """A Closed application's interview that isn't Cancelled took place: it has a date, and a date it is given is in
    the past. A Cancelled one keeps whatever date it has, or none (docs/adr/0009, docs/adr/0014)."""
    if status != "closed" or cancelled:
        return
    if at is None:
        raise ValueError(UNSCHEDULED_ON_CLOSED)
    if at > now:
        raise ValueError(FUTURE_ON_CLOSED)


# Example values shared by the request and response schemas.
EXAMPLE_COMPANY = "Northwind Robotics"
EXAMPLE_TITLE = "Frontend Engineer"
EXAMPLE_URL = "https://jobs.example.com/northwind/frontend-engineer"

COMPANY = Field(description="The company that advertises the role.", examples=[EXAMPLE_COMPANY])
TITLE = Field(description="The role's job title.", examples=[EXAMPLE_TITLE])
POSTING_URL = Field(
    default=None,
    description="The posting link (GLOSSARY.md): the posting on its company's job board, as an http(s) URL.",
    examples=[EXAMPLE_URL],
)
LOCATION = Field(
    default=None,
    description="How often the role is in the office (GLOSSARY.md, location): in_office, remote, or hybrid.",
    examples=["hybrid"],
)
OFFICE_DAYS = Field(
    default=None,
    description=(
        f"For a Hybrid role, how many days a week in the office ({OFFICE_DAYS_MIN}–{OFFICE_DAYS_MAX}). "
        "Only when the location is hybrid, and optional then."
    ),
    examples=[3],
)
SALARY = Field(default=None, description="The pay range, as the job seeker writes it.", examples=["$120k–$140k"])
SOURCE = (
    "Source (GLOSSARY.md): how the job seeker came to apply: `posting` (applied to the posting), `referral`, "
    "`recruiter` (a recruiter reached out), `cold_contact` (the job seeker reached out first), or `other`."
)
STATUS = "Where the application is in the job seeker's search (GLOSSARY.md, status): `active` or `closed`."
APPLIED_ON = "When the job seeker applied."
OUTCOME = (
    "Outcome (GLOSSARY.md): what a Closed application got, `offer` or `no_offer`. Required when the status is "
    "`closed`, and only then; cleared when it is reopened."
)
CAUSE = (
    "Cause (GLOSSARY.md): why a Closed application closed, optional, grouped by who ended it. They ended it: "
    "`rejected`, `position_filled`, `no_open_position`, or `no_response` (they never replied). You ended it: "
    "`withdrawn`, `accepted`, or `declined_offer`. Mutual: `not_the_right_fit`. `accepted` and `declined_offer` go "
    "with an `offer`, and the rest with `no_offer`. Only for a Closed application; cleared when it is reopened. Null "
    "when there is none."
)
CLOSED_ON = (
    "Closed date (GLOSSARY.md): the day the application was closed. Only for a Closed application, never before "
    "`applied_on` nor in the future. Set to today when it is closed without one, and cleared when it is "
    "reopened. Null for an application closed before Bigfoot recorded the date."
)
OUTCOME_NOTE = (
    "Outcome note (GLOSSARY.md): what the company said when the application ended, as plain text of at most "
    f"{OUTCOME_NOTE_MAX_LENGTH:,} characters. Only for a Closed application; cleared when it is reopened. Null when "
    "there is none."
)
EXAMPLE_OUTCOME_NOTE = "They went with an internal candidate."
CATEGORY = (
    "What the interview assesses (GLOSSARY.md, interview category, docs/adr/0007): recruiter, hiring_manager, "
    "technical, system_design, project_deep_dive, people_management, project_delivery, collaboration, culture, or "
    "decision_maker."
)
INTERVIEW_TITLE = (
    "The interview's name in the job seeker's own words (GLOSSARY.md, interview title), at most "
    f"{INTERVIEW_TITLE_MAX_LENGTH} characters. Required; the ends are trimmed."
)
EXAMPLE_INTERVIEW_TITLE = "Retrospective System Design"
AT = (
    "When the interview happens: a date and time, with a time zone. Null when the interview is Unscheduled "
    '(GLOSSARY.md, docs/adr/0009): upcoming, with no date and time yet, shown as "Date TBD". A Cancelled '
    "interview keeps its date, or its Date TBD (docs/adr/0014)."
)
AT_CREATE = (
    f"{AT} Required: send null for an Unscheduled interview; leaving the key out is refused. On a Closed application, "
    "null and a date in the future are refused (422) unless the interview is added Cancelled."
)
AT_PATCH = (
    f"{AT} Send null to make it Unscheduled. On a Closed application, null and a date in the future are refused (422) "
    "unless the interview is, or is made, Cancelled."
)
CANCELLED = (
    "Cancelled (GLOSSARY.md, docs/adr/0014): the interview was booked and called off, by the company or the job "
    "seeker. Stored, unlike Scheduled, Unscheduled, and Completed, which come from the date: a Cancelled interview "
    'keeps its date, or its Date TBD, reads "Cancelled", and is never completed. Turning it off gives back the '
    "status its date gives. Reopening its application leaves it Cancelled."
)
INTERVIEW_ANSWER_AT = (
    "Only when it isn't cancelled: when the interview took place, a date and time in the past with a time zone. An "
    "interview still dated after now stays on by sending that date unchanged."
)
INTERVIEW_ANSWER_CANCELLED = (
    "True when the interview was called off: it becomes Cancelled and keeps its date, or its Date TBD; send no `at` "
    "with it. False (the default) needs `at`."
)
INTERVIEW_ANSWERS = (
    "Only when closing an Active application (GLOSSARY.md, Close dialog): what became of each Unscheduled "
    "interview, or each one still dated after now: it took place (`at`, in the past), it is still on (`at`, its date "
    "unchanged), or it was Cancelled (`cancelled`). Applied in the same transaction as the status. Each `id` is one "
    "of this application's interviews, listed once. One of them left out becomes Cancelled, keeping its date or its "
    "Date TBD. No answer clears a date."
)
WAITING = (
    "Derived (GLOSSARY.md, Waiting): Active with no upcoming interview, Scheduled or Unscheduled, including a new one."
)
COMPLETED = (
    "Derived, never stored: the date is in the past and the interview isn't Cancelled. An Unscheduled interview (no "
    "date) is never completed, nor is a Cancelled one, whatever its date."
)
# Interview notes (GLOSSARY.md) are these three fields together.
WHAT_THEY_ASKED = (
    "What they asked (GLOSSARY.md, interview notes): the questions the interview asked, one per line, as plain "
    f"text of at most {WHAT_THEY_ASKED_MAX_LENGTH:,} characters. Null when there are none."
)
# How it went and prep notes are Markdown; the limit counts the Markdown as stored.
NOTES_MARKDOWN = (
    "Markdown: `#` to `###` titles, **bold**, *italics*, <u>underline</u>, `- ` and `1. ` lists, and a newline as a "
    "line break. Any HTML but `<u>` and `</u>` is removed when it is saved."
)
HOW_IT_WENT = (
    "How it went (GLOSSARY.md, interview notes): what the job seeker wrote about this interview, as "
    f"{NOTES_MARKDOWN} At most {HOW_IT_WENT_MAX_LENGTH:,} characters of Markdown. Null when there is none."
)
TAKEAWAY = (
    "Takeaway for next time (GLOSSARY.md, interview notes): one thing to do differently, as plain text of at "
    f"most {TAKEAWAY_MAX_LENGTH:,} characters. Null when there is none."
)
EXAMPLE_WHAT_THEY_ASKED = "How would you cache a feed?\nTell me about a disagreement with a designer."
EXAMPLE_HOW_IT_WENT = "**Friendly.** The caching question ran long.\n\n- Send a thank-you"
EXAMPLE_TAKEAWAY = "Draw the diagram first."
PREP_NOTES = (
    "Prep notes (GLOSSARY.md): what the job seeker wrote to get ready for this interview, separate from its "
    f"interview notes, as {NOTES_MARKDOWN} At most {INTERVIEW_PREP_NOTES_MAX_LENGTH:,} characters of Markdown. "
    "Null when there are none."
)
EXAMPLE_PREP_NOTES = "# Review\n\nThe caching chapter.\n\n1. Ask about the on-call rotation."
INTERVIEW_ORDER_DESCRIPTION = (
    "Ordered by date, then Unscheduled interviews last in the order they were added (docs/adr/0009)."
)
PARTICIPANT_ROLE = (
    f"What the participant does at the company, in the job seeker's words, at most {PARTICIPANT_ROLE_MAX_LENGTH} "
    "characters. Required; the ends are trimmed."
)
PARTICIPANT_NAME = (
    f"The participant's name, at most {PARTICIPANT_NAME_MAX_LENGTH} characters. Optional: null when the job seeker "
    "knows only the role."
)
PARTICIPANTS = (
    "Participants (GLOSSARY.md): the people from the company the job seeker meets in this interview, in the order "
    f"the job seeker listed them, 1 to {PARTICIPANTS_PER_INTERVIEW_MAX}. Each is a participant already on this "
    "application, by `id`, or someone new, without one. Sending an existing participant's `role` and `name` changes "
    "them on every interview they are in. A participant left in no interview is deleted."
)


ApplicationId = Annotated[UUID, Path(description="The application's id.")]
PostingId = Annotated[UUID, Path(description="The posting's id.")]
InterviewId = Annotated[UUID, Path(description="The interview's id.")]
AccessTokenId = Annotated[UUID, Path(description="The access token's id.")]
ShareLinkId = Annotated[
    str, Path(description="The share link's id: 10 URL-safe characters.", pattern=r"^[A-Za-z0-9_-]{10}$")
]


class ErrorMessage(BaseModel):
    detail: str = Field(description="What went wrong.", examples=["Application not found"])


# The status values and the date column were renamed (GLOSSARY.md, status); a script still sending the old names is
# told the new ones.
RENAMED_STATUSES = {"in_progress": "active", "done": "closed"}


def refuse_old_names(data: Any) -> Any:
    """Refuse the old names with a message naming the new one, instead of a bare "not permitted"."""
    if isinstance(data, dict):
        if "done_on" in data:
            raise ValueError("done_on is now closed_on")
        if (old := data.get("status")) in RENAMED_STATUSES:
            raise ValueError(f"status {old} is now {RENAMED_STATUSES[old]}")
    return data


class ApplicationCreate(BaseModel):
    """A new application. Blank optional text is stored as null."""

    model_config = ConfigDict(extra="forbid")

    company: Company = COMPANY
    title: Title = TITLE
    posting_url: PostingUrl = POSTING_URL
    location: Location | None = LOCATION
    office_days: OfficeDays | None = OFFICE_DAYS
    salary: Salary = SALARY
    applied_on: date | None = Field(
        default=None, description="When the job seeker applied. Defaults to today.", examples=["2026-11-02"]
    )
    source: Source = Field(default="posting", description=f"{SOURCE} Defaults to `posting`.", examples=["referral"])
    status: Status = Field(default="active", description=STATUS)
    outcome: Outcome | None = Field(default=None, description=OUTCOME)
    cause: Cause | None = Field(default=None, description=CAUSE, examples=["position_filled"])
    closed_on: date | None = Field(default=None, description=CLOSED_ON, examples=["2026-11-16"])
    outcome_note: OutcomeNote = Field(
        default=None, description=f"{OUTCOME_NOTE} Blank is stored as null.", examples=[EXAMPLE_OUTCOME_NOTE]
    )

    @model_validator(mode="before")
    @classmethod
    def _old_names(cls, data: Any) -> Any:
        return refuse_old_names(data)

    @model_validator(mode="after")
    def _outcome_matches_status(self) -> "ApplicationCreate":
        check_outcome(self.status, self.outcome, self.cause)
        check_office_days(self.location, self.office_days)
        check_closed(self.status, self.closed_on, self.outcome_note, self.applied_on)
        return self


# Any one line of text: what isn't an Ashby or Greenhouse posting link is answered with `unsupported`, not a 422.
PostingLink = Annotated[
    str, Field(max_length=POSTING_URL_MAX_LENGTH), AfterValidator(_one_line), AfterValidator(_required_text)
]


class FromLink(BaseModel):
    """What adding from a posting link sends: the link to a posting on Ashby or Greenhouse, and any
    company and title typed, which win over the posting's."""

    model_config = ConfigDict(extra="forbid")

    posting_url: PostingLink = Field(
        description=(
            "The posting link: `https://jobs.ashbyhq.com/<board>/<job id>`, or "
            "`https://boards.greenhouse.io/<board>/jobs/<job id>` (or `job-boards.greenhouse.io`)."
        ),
        examples=["https://jobs.ashbyhq.com/northwind/2509c10c-7cc6-4675-8c7b-cd32ec81ea8b"],
    )
    company: Company | None = Field(
        default=None, description="Saved instead of the posting's company, when sent.", examples=[EXAMPLE_COMPANY]
    )
    title: Title | None = Field(
        default=None, description="Saved instead of the posting's title, when sent.", examples=[EXAMPLE_TITLE]
    )


class ApplicationFromLink(FromLink):
    """A new application from its posting link."""

    applied_on: date | None = Field(
        default=None, description="When the job seeker applied. Defaults to today.", examples=["2026-11-02"]
    )
    source: Source = Field(default="posting", description=f"{SOURCE} Defaults to `posting`.", examples=["referral"])


class PostingFromLink(FromLink):
    """A new posting from its posting link."""


class PostingProblem(BaseModel):
    """Why a posting link gave no posting to add."""

    detail: str = Field(description="What went wrong.", examples=["No posting at that link on Ashby."])
    reason: Reason = Field(
        description=(
            "`unsupported`: not an Ashby or Greenhouse posting link. `not_found`: the board has no such "
            "posting (closed, removed, or a wrong id). `unreachable`: the board didn't answer with one in time."
        ),
        examples=["not_found"],
    )
    board: Board | None = Field(
        description="The board the link is on; null for an unsupported link.", examples=["ashby"]
    )


class InterviewAnswer(BaseModel):
    """What became of one interview, sent with closing its application (GLOSSARY.md, Close dialog): it took place,
    it is still on, or it was Cancelled."""

    model_config = ConfigDict(extra="forbid")

    id: UUID = Field(description="One of this application's interviews.")
    at: InterviewAt | None = Field(default=None, description=INTERVIEW_ANSWER_AT, examples=["2026-11-20T17:00:00Z"])
    cancelled: bool = Field(default=False, description=INTERVIEW_ANSWER_CANCELLED, examples=[False])

    @model_validator(mode="after")
    def _a_date_or_cancelled(self) -> "InterviewAnswer":
        if self.cancelled and "at" in self.model_fields_set:
            raise ValueError("send at or cancelled, not both: a Cancelled interview keeps its date")
        if not self.cancelled and self.at is None:
            raise ValueError("at is required unless the interview is cancelled")
        return self


def _distinct_answers(value: list[InterviewAnswer]) -> list[InterviewAnswer]:
    if len({answer.id for answer in value}) != len(value):
        raise ValueError("lists the same interview twice")
    return value


InterviewAnswers = Annotated[
    list[InterviewAnswer], Field(max_length=INTERVIEWS_PER_APPLICATION_MAX), AfterValidator(_distinct_answers)
]


class ApplicationPatch(BaseModel):
    """Only the fields sent are changed; send null to clear one. Reopening clears the outcome, cause, closed date, and
    outcome note; closing dates it today unless a date is sent, and `interviews` says what became of each interview
    still ahead. Any location but hybrid clears the office days."""

    model_config = ConfigDict(extra="forbid")

    company: Company | None = Field(default=None, description=COMPANY.description, examples=COMPANY.examples)
    title: Title | None = Field(default=None, description=TITLE.description, examples=TITLE.examples)
    posting_url: PostingUrl = POSTING_URL
    location: Location | None = LOCATION
    office_days: OfficeDays | None = OFFICE_DAYS
    salary: Salary = SALARY
    applied_on: date | None = Field(
        default=None, description="When the job seeker applied. Cannot be cleared.", examples=["2026-11-02"]
    )
    source: Source | None = Field(default=None, description=f"{SOURCE} Cannot be cleared.", examples=["referral"])
    status: Status | None = Field(default=None, description=f"{STATUS} Cannot be cleared.", examples=["closed"])
    outcome: Outcome | None = Field(default=None, description=OUTCOME, examples=["no_offer"])
    cause: Cause | None = Field(default=None, description=CAUSE, examples=["position_filled"])
    closed_on: date | None = Field(default=None, description=CLOSED_ON, examples=["2026-11-16"])
    outcome_note: OutcomeNote = Field(
        default=None, description=f"{OUTCOME_NOTE} Blank is stored as null.", examples=[EXAMPLE_OUTCOME_NOTE]
    )
    interviews: InterviewAnswers | None = Field(
        default=None,
        description=INTERVIEW_ANSWERS,
        examples=[[{"id": "8a1f0c52-6f8e-4c43-9a5e-2b7d0e9b1c4d", "cancelled": True}]],
    )

    @model_validator(mode="before")
    @classmethod
    def _old_names(cls, data: Any) -> Any:
        return refuse_old_names(data)

    @model_validator(mode="after")
    def _required_fields_not_cleared(self) -> "ApplicationPatch":
        for name in ("company", "title", "applied_on", "source", "status", "interviews"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be cleared")
        return self


def check_outcome(status: str, outcome: str | None, cause: str | None) -> None:
    """An outcome exactly when Closed; a cause only then, and only with the outcome it goes with."""
    if status == "closed" and outcome is None:
        raise ValueError("outcome is required when the status is closed")
    if status != "closed" and outcome is not None:
        raise ValueError("outcome is only for a closed application")
    if cause is None:
        return
    if status != "closed":
        raise ValueError("cause is only for a closed application")
    if outcome == "offer" and cause not in OFFER_CAUSES:
        raise ValueError("cause with an offer is accepted or declined_offer")
    if outcome == "no_offer" and cause in OFFER_CAUSES:
        raise ValueError(f"cause {cause} goes with an offer")


def latest_day() -> date:
    """The latest closed date or applied date allowed: tomorrow in UTC, which is already today in the time zones
    ahead of it."""
    return datetime.now(UTC).date() + timedelta(days=1)


def mark_applied_on(applied_on: date | None) -> date:
    """Mark applied's applied date: the one sent, never in the future, or today in UTC."""
    if applied_on is None:
        return datetime.now(UTC).date()
    if applied_on > latest_day():
        raise ValueError("applied_on cannot be in the future")
    return applied_on


def check_closed(status: str, closed_on: date | None, outcome_note: str | None, applied_on: date | None) -> None:
    """The closed date and outcome note are only for a Closed application; the date is between applying and today."""
    if status != "closed":
        if closed_on is not None:
            raise ValueError("closed_on is only for a closed application")
        if outcome_note is not None:
            raise ValueError("outcome_note is only for a closed application")
        return
    if closed_on is None:
        return
    if applied_on is not None and closed_on < applied_on:
        raise ValueError("closed_on cannot be before applied_on")
    if closed_on > latest_day():
        raise ValueError("closed_on cannot be in the future")


def check_office_days(location: str | None, office_days: int | None) -> None:
    if office_days is not None and location != "hybrid":
        raise ValueError("office_days is only for a hybrid location")


class Participant(BaseModel):
    """Someone from the company whom the job seeker meets (GLOSSARY.md). Belongs to one application and can be
    in several of its interviews."""

    id: UUID
    role: str = Field(description=PARTICIPANT_ROLE, examples=["Sr Director, Product"])
    name: str | None = Field(description=PARTICIPANT_NAME, examples=["Dana Lee"])


class ParticipantInput(BaseModel):
    """A participant as an interview sends them: one already on the application, by `id`, or someone new."""

    model_config = ConfigDict(extra="forbid")

    id: UUID | None = Field(
        default=None,
        description=(
            "A participant already on this application. Omit for someone new. Their role and name become those "
            "sent, on every interview they are in."
        ),
    )
    role: ParticipantRole = Field(description=PARTICIPANT_ROLE, examples=["Sr Director, Product"])
    name: ParticipantName = Field(default=None, description=f"{PARTICIPANT_NAME} Blank is stored as null.")


def _distinct_participants(value: list[ParticipantInput]) -> list[ParticipantInput]:
    ids = [p.id for p in value if p.id is not None]
    if len(ids) != len(set(ids)):
        raise ValueError("lists the same participant twice")
    return value


Participants = Annotated[
    list[ParticipantInput],
    Field(min_length=1, max_length=PARTICIPANTS_PER_INTERVIEW_MAX),
    AfterValidator(_distinct_participants),
]
EXAMPLE_PARTICIPANTS = [{"role": "Recruiter", "name": "Dana Lee"}, {"role": "Engineering Manager", "name": None}]


class InterviewCreate(BaseModel):
    """A new interview for an application."""

    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory = Field(description=CATEGORY, examples=["system_design"])
    title: InterviewTitle = Field(description=INTERVIEW_TITLE, examples=[EXAMPLE_INTERVIEW_TITLE])
    at: InterviewAt | None = Field(description=AT_CREATE, examples=["2026-11-20T17:00:00Z"])
    cancelled: bool = Field(default=False, description=CANCELLED, examples=[False])
    what_they_asked: WhatTheyAsked = Field(
        default=None, description=f"{WHAT_THEY_ASKED} Blank is stored as null.", examples=[None]
    )
    how_it_went: HowItWent = Field(default=None, description=f"{HOW_IT_WENT} Blank is stored as null.", examples=[None])
    takeaway: Takeaway = Field(default=None, description=f"{TAKEAWAY} Blank is stored as null.", examples=[None])
    prep_notes: PrepNotes = Field(
        default=None, description=f"{PREP_NOTES} Blank is stored as null.", examples=[EXAMPLE_PREP_NOTES]
    )
    participants: Participants = Field(description=f"{PARTICIPANTS} Required.", examples=[EXAMPLE_PARTICIPANTS])


class InterviewPatch(BaseModel):
    """Only the fields sent are changed; send null for an interview notes field or `prep_notes` to clear it.
    `at: null` makes the interview Unscheduled, and `cancelled` makes it Cancelled, or not, keeping its date.
    `participants` replaces them all."""

    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory | None = Field(
        default=None, description=f"{CATEGORY} Cannot be cleared.", examples=["hiring_manager"]
    )
    title: InterviewTitle | None = Field(
        default=None,
        description=f"{INTERVIEW_TITLE} Cannot be cleared.",
        examples=["Strategic Alignment with Sr Director"],
    )
    at: InterviewAt | None = Field(default=None, description=AT_PATCH, examples=["2026-11-27T15:30:00Z"])
    cancelled: bool | None = Field(default=None, description=f"{CANCELLED} Cannot be cleared.", examples=[True])
    what_they_asked: WhatTheyAsked = Field(
        default=None, description=f"{WHAT_THEY_ASKED} Blank is stored as null.", examples=[EXAMPLE_WHAT_THEY_ASKED]
    )
    how_it_went: HowItWent = Field(
        default=None, description=f"{HOW_IT_WENT} Blank is stored as null.", examples=[EXAMPLE_HOW_IT_WENT]
    )
    takeaway: Takeaway = Field(
        default=None, description=f"{TAKEAWAY} Blank is stored as null.", examples=[EXAMPLE_TAKEAWAY]
    )
    prep_notes: PrepNotes = Field(
        default=None, description=f"{PREP_NOTES} Blank is stored as null.", examples=[EXAMPLE_PREP_NOTES]
    )
    participants: Participants | None = Field(
        default=None, description=f"{PARTICIPANTS} Cannot be cleared.", examples=[EXAMPLE_PARTICIPANTS]
    )

    @model_validator(mode="after")
    def _required_fields_not_cleared(self) -> "InterviewPatch":
        for field in ("category", "title", "cancelled", "participants"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be cleared")
        return self


class Interview(BaseModel):
    """One conversation in a company's hiring process, belonging to one application."""

    id: UUID
    application_id: UUID = Field(description="The application this interview belongs to.")
    category: InterviewCategory = Field(description=CATEGORY, examples=["system_design"])
    title: str = Field(description=INTERVIEW_TITLE, examples=[EXAMPLE_INTERVIEW_TITLE])
    at: datetime | None = Field(description=AT, examples=["2026-11-20T17:00:00Z"])
    cancelled: bool = Field(description=CANCELLED, examples=[False])
    what_they_asked: str | None = Field(description=WHAT_THEY_ASKED, examples=[EXAMPLE_WHAT_THEY_ASKED])
    how_it_went: str | None = Field(description=HOW_IT_WENT, examples=[EXAMPLE_HOW_IT_WENT])
    takeaway: str | None = Field(description=TAKEAWAY, examples=[EXAMPLE_TAKEAWAY])
    prep_notes: str | None = Field(description=PREP_NOTES, examples=[EXAMPLE_PREP_NOTES])
    participants: list[Participant] = Field(
        description=(
            "Participants (GLOSSARY.md): who the job seeker meets, in the order they listed them. Empty for an "
            "interview added before Bigfoot recorded participants."
        )
    )
    completed: bool = Field(
        description=COMPLETED,
        examples=[False],
    )
    created_at: datetime
    updated_at: datetime


class Application(BaseModel):
    """A posting the job seeker has applied to (GLOSSARY.md): one role at one company, from applying to its
    outcome, with its interviews."""

    id: UUID
    company: str = COMPANY
    title: str = TITLE
    posting_url: str | None = Field(description=POSTING_URL.description, examples=POSTING_URL.examples)
    location: Location | None = Field(description=LOCATION.description, examples=LOCATION.examples)
    office_days: int | None = Field(description=OFFICE_DAYS.description, examples=OFFICE_DAYS.examples)
    salary: str | None = Field(description=SALARY.description, examples=SALARY.examples)
    applied_on: date = Field(description=APPLIED_ON, examples=["2026-11-02"])
    source: Source = Field(description=SOURCE, examples=["referral"])
    status: Status = Field(description=STATUS)
    outcome: Outcome | None = Field(description=OUTCOME)
    cause: Cause | None = Field(description=CAUSE, examples=["position_filled"])
    closed_on: date | None = Field(description=CLOSED_ON, examples=["2026-11-16"])
    outcome_note: str | None = Field(description=OUTCOME_NOTE, examples=[EXAMPLE_OUTCOME_NOTE])
    interviews: list[Interview] = Field(description=INTERVIEW_ORDER_DESCRIPTION)
    is_waiting: bool = Field(description=WAITING)
    waiting_since: datetime | date | None = Field(
        description=(
            "While waiting: when the last dated, completed interview happened (a timestamp), or else the "
            "applied date. Null when not waiting."
        ),
        examples=["2026-11-08T17:00:00Z"],
    )
    is_sample: bool = Field(description="A sample application that Bigfoot created for a new job seeker.")
    created_at: datetime
    updated_at: datetime


SAVED_AT = "When the job seeker saved the posting."


class PostingCreate(BaseModel):
    """A new posting (GLOSSARY.md): a role a company advertises that the job seeker saves to apply to. Blank
    optional text is stored as null."""

    model_config = ConfigDict(extra="forbid")

    company: Company = COMPANY
    title: Title = TITLE
    posting_url: PostingUrl = POSTING_URL
    location: Location | None = LOCATION
    office_days: OfficeDays | None = OFFICE_DAYS
    salary: Salary = SALARY

    @model_validator(mode="after")
    def _office_days_only_hybrid(self) -> "PostingCreate":
        check_office_days(self.location, self.office_days)
        return self


class PostingPatch(BaseModel):
    """Only the fields sent are changed; send null to clear an optional field. Setting the location to anything
    but hybrid without office_days clears the office days."""

    model_config = ConfigDict(extra="forbid")

    company: Company | None = Field(default=None, description=COMPANY.description, examples=COMPANY.examples)
    title: Title | None = Field(default=None, description=TITLE.description, examples=TITLE.examples)
    posting_url: PostingUrl = POSTING_URL
    location: Location | None = LOCATION
    office_days: OfficeDays | None = OFFICE_DAYS
    salary: Salary = SALARY

    @model_validator(mode="after")
    def _required_fields_not_cleared(self) -> "PostingPatch":
        for name in ("company", "title"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be cleared")
        return self


class MarkApplied(BaseModel):
    """Mark applied (GLOSSARY.md, posting): the applied date the new application gets."""

    model_config = ConfigDict(extra="forbid")

    applied_on: date | None = Field(
        default=None,
        description="When the job seeker applied: today when not sent, and never in the future.",
        examples=["2026-11-02"],
    )


class Posting(BaseModel):
    """A role a company advertises that the job seeker has saved to apply to (GLOSSARY.md, docs/adr/0012). It
    has no applied date, status, or interviews: Mark applied turns it into an application with the same id."""

    id: UUID
    company: str = COMPANY
    title: str = TITLE
    posting_url: str | None = Field(description=POSTING_URL.description, examples=POSTING_URL.examples)
    location: Location | None = Field(description=LOCATION.description, examples=LOCATION.examples)
    office_days: int | None = Field(description=OFFICE_DAYS.description, examples=OFFICE_DAYS.examples)
    salary: str | None = Field(description=SALARY.description, examples=SALARY.examples)
    is_sample: bool = Field(description="A sample posting that Bigfoot created for a new job seeker.")
    created_at: datetime = Field(description=SAVED_AT)
    updated_at: datetime


class AccessTokenCreate(BaseModel):
    """A new access token. Only its name is chosen; it always expires a year after it is created."""

    model_config = ConfigDict(extra="forbid")

    name: Annotated[RequiredText, AfterValidator(_no_control_characters)] = Field(
        max_length=ACCESS_TOKEN_NAME_MAX,
        description="What the token is for, so the job seeker can tell their tokens apart. Names can repeat.",
        examples=["Calendar cron job"],
    )


class AccessToken(BaseModel):
    """A secret a job seeker gives a script so it can use the API as them (GLOSSARY.md). Never includes
    the secret: Bigfoot stores only its hash."""

    id: UUID
    name: str = Field(description="What the job seeker called the token.", examples=["Calendar cron job"])
    created_at: datetime
    last_used_at: datetime | None = Field(
        description="When a request last used the token, to within a minute; null until one does.",
        examples=["2026-11-20T17:00:00Z"],
    )
    expires_at: datetime = Field(
        description="When the token stops working: a year after it was created.", examples=["2027-11-16T17:00:00Z"]
    )
    expired: bool = Field(
        description="Derived, never stored: `expires_at` has passed, so the token no longer works.", examples=[False]
    )


class NewAccessToken(AccessToken):
    """An access token as returned once, when it is created."""

    token: str = Field(
        description="The secret to send as `Authorization: Bearer …`. Shown only in this response.",
        examples=[f"{ACCESS_TOKEN_PREFIX}3q2-7wQx0yJm5kV9nRb8sT1uZc4dEfGhIjKlMnOpQr"],
    )


Passcode = Annotated[
    str,
    Field(
        min_length=PASSCODE_MIN_LENGTH,
        max_length=PASSCODE_MAX_LENGTH,
        description=(
            f"The passcode (GLOSSARY.md) a viewer types to open the share link: {PASSCODE_MIN_LENGTH} to "
            f"{PASSCODE_MAX_LENGTH} characters, kept exactly as sent. Bigfoot stores only an argon2id hash of it."
        ),
        examples=[EXAMPLE_PASSCODE],
    ),
    AfterValidator(_not_blank),
    AfterValidator(_no_control_characters),
]


class ShareLinkCreate(BaseModel):
    """A new share link: who it's for and its passcode. It always expires 7 days after it is created."""

    model_config = ConfigDict(extra="forbid")

    label: Annotated[RequiredText, AfterValidator(_no_control_characters)] = Field(
        max_length=SHARE_LINK_LABEL_MAX,
        description="Who the link is for, so the job seeker can tell their links apart. Only they see it.",
        examples=["Mom & Dad"],
    )
    passcode: Passcode
    shared_by: Annotated[RequiredText, AfterValidator(_no_control_characters)] = Field(
        max_length=SHARED_BY_MAX,
        description='The job seeker\'s name as their viewers see it: "Shared by Wisam Zaghal".',
        examples=["Wisam Zaghal"],
    )


class PasscodeChange(BaseModel):
    """A share link's new passcode."""

    model_config = ConfigDict(extra="forbid")

    passcode: Passcode


class ShareLink(BaseModel):
    """A private link a job seeker makes so a viewer can follow their search (GLOSSARY.md). Never
    includes the passcode: Bigfoot stores only its hash."""

    id: str = Field(description="10 URL-safe characters: the link is `/journey/<id>`.", examples=["k7Qm2x9PaB"])
    label: str = Field(description="Who the link is for, as the job seeker wrote it.", examples=["Mom & Dad"])
    created_at: datetime
    passcode_set_at: datetime = Field(
        description="When the passcode was last set: at creation, or by Change passcode.",
        examples=["2026-11-20T17:00:00Z"],
    )
    expires_at: datetime = Field(
        description="When the link stops working: 7 days after it was created or last renewed.",
        examples=["2026-11-27T17:00:00Z"],
    )
    last_opened_at: datetime | None = Field(
        description="When a viewer last opened the link; null until one does.", examples=["2026-11-21T13:12:00Z"]
    )
    expired: bool = Field(
        description="Derived, never stored: `expires_at` has passed, so the link no longer opens.", examples=[False]
    )


class NewShareLink(ShareLink):
    """A share link as returned when it is created or its passcode changes: the one time the passcode is shown."""

    passcode: str = Field(description="The passcode, shown only in this response.", examples=[EXAMPLE_PASSCODE])


class PasscodeAttempt(BaseModel):
    """What a viewer typed to open a share link."""

    model_config = ConfigDict(extra="forbid")

    passcode: str = Field(max_length=PASSCODE_MAX_LENGTH, description="The passcode as typed.")


class ViewerToken(BaseModel):
    """A viewer's credential for one share link, returned when the passcode is right (docs/adr/0008)."""

    token: str = Field(description="Send as `Authorization: Bearer …` to read the journey.")
    expires_at: datetime = Field(description="When the token stops working: when the share link expires.")


class ShareLinkStatus(BaseModel):
    """What a share link's passcode page needs, before the passcode is typed. Nothing else about the
    job seeker: the link id alone opens no more than this."""

    shared_by: str | None = Field(
        description="The job seeker's name as their viewers see it; null for a link made before Bigfoot stored it.",
        examples=["Wisam Zaghal"],
    )
    expired: bool = Field(description="The link has expired: it opens again only once the job seeker renews it.")
    locked: bool = Field(
        description="5 wrong passcodes were typed in the last 15 minutes, so none is accepted until they age out."
    )


class JourneyInterview(BaseModel):
    """An interview as a viewer sees it: what it is and when, never its notes."""

    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory = Field(description=CATEGORY, examples=["hiring_manager"])
    title: str = Field(description=INTERVIEW_TITLE, examples=["Hiring Manager"])
    at: datetime | None = Field(description=AT, examples=["2026-11-24T19:00:00Z"])
    completed: bool = Field(description=COMPLETED, examples=[False])


COMPANY_NUMBER = Field(
    description=(
        "A number for the company, the same for each of the job seeker's applications to it (ignoring case and "
        "spaces at the ends), numbered by first application: so a viewer can count different companies without "
        "learning the names of Closed applications' companies. It means nothing outside this response."
    ),
    examples=[3],
)


class OtherCompletedInterview(BaseModel):
    """A completed interview of a Closed application without an Offer: when it happened and a number for its
    company, nothing else."""

    model_config = ConfigDict(extra="forbid")

    at: datetime = Field(description="When the interview happened.", examples=["2026-11-12T15:00:00Z"])
    company_number: int = COMPANY_NUMBER


class JourneyApplication(BaseModel):
    """An Active application or an Offer as a viewer sees it: no salary, posting link, location, or notes."""

    model_config = ConfigDict(extra="forbid")

    company: str = COMPANY
    company_number: int = COMPANY_NUMBER
    title: str = TITLE
    applied_on: date = Field(description="When the job seeker applied.", examples=["2026-11-02"])
    offer: bool = Field(description="Closed with an Offer; otherwise the application is Active.")
    is_waiting: bool = Field(description=WAITING)
    waiting_since: datetime | date | None = Field(
        description=(
            "While waiting: when the last completed interview happened (a timestamp), or else the applied date. "
            "Null when not waiting."
        ),
        examples=["2026-11-08T17:00:00Z"],
    )
    interviews: list[JourneyInterview] = Field(description=INTERVIEW_ORDER_DESCRIPTION)


class Journey(BaseModel):
    """What a viewer of a share link sees (GLOSSARY.md, journey; docs/adr/0008): the job seeker's Active
    applications and Offers, when their other Closed applications' interviews happened, and nothing the
    job seeker keeps private or that grades them."""

    model_config = ConfigDict(extra="forbid")

    shared_by: str | None = Field(
        description="The job seeker's name as their viewers see it; null for a link made before Bigfoot stored it.",
        examples=["Wisam Zaghal"],
    )
    first_applied_on: date | None = Field(
        description="When the job seeker's first application, of any status, was sent: where Interviews each month "
        "starts. Null with no applications.",
        examples=["2026-09-08"],
    )
    applications: list[JourneyApplication] = Field(description="Oldest applied first.")
    other_completed_interviews: list[OtherCompletedInterview] = Field(
        description=(
            "Each completed interview of the other Closed applications, those without an Offer, oldest first: for "
            "the count of interviews completed this month (BIG-206) and Interviews each month (BIG-361). Nothing "
            "else of those applications is sent."
        ),
    )


class Health(BaseModel):
    status: Literal["ok"]


class JobSeeker(BaseModel):
    """Everything Bigfoot's database holds about the job seeker besides their applications."""

    job_seeker_id: str = Field(description="The Google account id.")
    created_at: datetime = Field(description="When they first signed in: their account's created date.")
    samples_seeded_at: datetime | None = Field(
        description=(
            "When they received sample applications; null if they never did. Bigfoot no longer gives them (BIG-326)."
        )
    )
    last_seen_at: datetime = Field(description="When they last signed in.")
