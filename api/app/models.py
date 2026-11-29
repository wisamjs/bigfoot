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
    InterviewCategory,
    Location,
    Outcome,
    Status,
)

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


# Anything a browser would read as a tag: `<` then a letter, `/`, `!` or `?`, up to the next `>`.
# Broader than what Markdown reads as HTML, so a tag Markdown would leave as text (such as
# "<svg/onload=…>") can't run where the notes are ever shown as HTML. A comment (`<!--`) is one too,
# up to its first `>`: matching on to `-->` would make text of many unclosed `<!--` slow to clean,
# and what a comment leaves behind is text. A backslash before `<` keeps it text.
RAW_HTML = re.compile(r"(?<!\\)<[A-Za-z/!?][^>]*>")
# The only HTML notes' Markdown keeps (BIG-214), as src/components/ui/markdown.ts reads it.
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
    """Rejects text that is only whitespace, without trimming it: a Passcode is kept exactly as sent."""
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


# A Scheduled Interview has a date and time together; an Unscheduled one has neither (docs/adr/0009).
InterviewAt = Annotated[datetime, BeforeValidator(_has_a_time)]

UNSCHEDULED_ON_DONE = "Only an In Progress Application's Interview can be added Unscheduled (at: null)."
FUTURE_ON_DONE = "A Done Application's Interview can only be given a date in the past."


def check_unscheduled(status: str, at: datetime | None) -> None:
    """A new Interview can be Unscheduled (no date) only on an In Progress Application (docs/adr/0009)."""
    if at is None and status != "in_progress":
        raise ValueError(UNSCHEDULED_ON_DONE)


def check_done_interview_at(status: str, at: datetime | None, now: datetime) -> None:
    """A Done Application's Interview is given a date in the past, or none, which makes it Abandoned (docs/adr/0009)."""
    if status == "done" and at is not None and at > now:
        raise ValueError(FUTURE_ON_DONE)


# Example values shared by the request and response schemas.
EXAMPLE_COMPANY = "Northwind Robotics"
EXAMPLE_TITLE = "Frontend Engineer"
EXAMPLE_URL = "https://jobs.example.com/northwind/frontend-engineer"

COMPANY = Field(description="The company the job seeker applied to.", examples=[EXAMPLE_COMPANY])
TITLE = Field(description="The role's job title.", examples=[EXAMPLE_TITLE])
POSTING_URL = Field(default=None, description="The job posting, as an http(s) URL.", examples=[EXAMPLE_URL])
LOCATION = Field(
    default=None,
    description="How often the role is in the office (GLOSSARY.md, Location): in_office, remote, or hybrid.",
    examples=["hybrid"],
)
OFFICE_DAYS = Field(
    default=None,
    description=(
        f"For a Hybrid role, how many days a week in the office ({OFFICE_DAYS_MIN}–{OFFICE_DAYS_MAX}). "
        "Only when the Location is hybrid, and optional then."
    ),
    examples=[3],
)
SALARY = Field(default=None, description="The pay range, as the job seeker writes it.", examples=["$120k–$140k"])
STATUS = "Whether the Application is still going (GLOSSARY.md, Status)."
OUTCOME = "How a Done Application ended. Required when the status is `done`, and only then."
DONE_ON = (
    "Done date (GLOSSARY.md): the day the Application was marked Done. Only for a Done Application, never before "
    "`applied_on` nor in the future. Set to today when it is marked Done without one, and cleared when it is "
    "reopened. Null for an Application marked Done before Bigfoot recorded the date."
)
OUTCOME_NOTE = (
    "Outcome note (GLOSSARY.md): what the company said when the Application ended, as plain text of at most "
    f"{OUTCOME_NOTE_MAX_LENGTH:,} characters. Only for a Done Application; cleared when it is reopened. Null when "
    "there is none."
)
EXAMPLE_OUTCOME_NOTE = "They went with an internal candidate."
CATEGORY = (
    "What the Interview assesses (GLOSSARY.md, Interview category, docs/adr/0007): recruiter, hiring_manager, "
    "technical, system_design, project_deep_dive, people_management, project_delivery, collaboration, culture, or "
    "decision_maker."
)
INTERVIEW_TITLE = (
    "The Interview's name in the job seeker's own words (GLOSSARY.md, Interview title), at most "
    f"{INTERVIEW_TITLE_MAX_LENGTH} characters. Required; the ends are trimmed."
)
EXAMPLE_INTERVIEW_TITLE = "Retrospective System Design"
AT = (
    "When the Interview happens: a date and time, with a time zone. Null when the Interview is Unscheduled "
    '(GLOSSARY.md, docs/adr/0009): upcoming, with no date and time yet, shown as "Date TBD". On a Done '
    'Application, null means the Interview is Abandoned: it never took place, shown as "Didn\'t happen".'
)
AT_CREATE = (
    f"{AT} Required: send null for an Unscheduled Interview; leaving the key out is refused. On a Done Application, "
    "null and a date in the future are refused (422)."
)
AT_PATCH = (
    f"{AT} Send null to make it Unscheduled, or Abandoned on a Done Application, where a date in the future is "
    "refused (422)."
)
INTERVIEW_ANSWER_AT = (
    "When the Interview took place, a date and time in the past with a time zone; or null when it didn't happen, "
    "which leaves it Abandoned. An Interview still dated after now can keep that date by sending it unchanged."
)
INTERVIEW_ANSWERS = (
    "Only when marking an In Progress Application Done (GLOSSARY.md, Abandoned): whether each Unscheduled "
    "Interview, or each one still dated after now, happened. Applied in the same transaction as the Status. Each "
    "`id` is one of this Application's Interviews, listed once. An Unscheduled Interview left out stays undated "
    "and becomes Abandoned; one still dated after now that is left out loses its date and becomes Abandoned too."
)
WAITING = (
    "Derived (GLOSSARY.md, Waiting): In Progress with no upcoming Interview, Scheduled or Unscheduled, including a "
    "new one."
)
COMPLETED = (
    "Derived, never stored: the date is in the past. An Interview with no date, Unscheduled or Abandoned, is never "
    "completed."
)
# Interview notes (GLOSSARY.md) are these three fields together.
WHAT_THEY_ASKED = (
    "What they asked (GLOSSARY.md, Interview notes): the questions the Interview asked, one per line, as plain "
    f"text of at most {WHAT_THEY_ASKED_MAX_LENGTH:,} characters. Null when there are none."
)
# How it went and Prep notes are Markdown (BIG-214); the limit counts the Markdown as stored.
NOTES_MARKDOWN = (
    "Markdown: `#` to `###` titles, **bold**, *italics*, <u>underline</u>, `- ` and `1. ` lists, and a newline as a "
    "line break. Any HTML but `<u>` and `</u>` is removed when it is saved."
)
HOW_IT_WENT = (
    "How it went (GLOSSARY.md, Interview notes): what the job seeker wrote about this Interview, as "
    f"{NOTES_MARKDOWN} At most {HOW_IT_WENT_MAX_LENGTH:,} characters of Markdown. Null when there is none."
)
TAKEAWAY = (
    "Takeaway for next time (GLOSSARY.md, Interview notes): one thing to do differently, as plain text of at "
    f"most {TAKEAWAY_MAX_LENGTH:,} characters. Null when there is none."
)
EXAMPLE_WHAT_THEY_ASKED = "How would you cache a feed?\nTell me about a disagreement with a designer."
EXAMPLE_HOW_IT_WENT = "**Friendly.** The caching question ran long.\n\n- Send a thank-you"
EXAMPLE_TAKEAWAY = "Draw the diagram first."
PREP_NOTES = (
    "Prep notes (GLOSSARY.md): what the job seeker wrote to get ready for this Interview, separate from its "
    f"Interview notes, as {NOTES_MARKDOWN} At most {INTERVIEW_PREP_NOTES_MAX_LENGTH:,} characters of Markdown. "
    "Null when there are none."
)
EXAMPLE_PREP_NOTES = "# Review\n\nThe caching chapter.\n\n1. Ask about the on-call rotation."
INTERVIEW_ORDER_DESCRIPTION = (
    "Ordered by date, then Unscheduled Interviews last in the order they were added (docs/adr/0009)."
)
PARTICIPANT_ROLE = (
    f"What the Participant does at the company, in the job seeker's words, at most {PARTICIPANT_ROLE_MAX_LENGTH} "
    "characters. Required; the ends are trimmed."
)
PARTICIPANT_NAME = (
    f"The Participant's name, at most {PARTICIPANT_NAME_MAX_LENGTH} characters. Optional: null when the job seeker "
    "knows only the role."
)
PARTICIPANTS = (
    "Participants (GLOSSARY.md): the people from the company the job seeker meets in this Interview, in the order "
    f"the job seeker listed them, 1 to {PARTICIPANTS_PER_INTERVIEW_MAX}. Each is a Participant already on this "
    "Application, by `id`, or someone new, without one. Sending an existing Participant's `role` and `name` changes "
    "them on every Interview they are in. A Participant left in no Interview is deleted."
)


ApplicationId = Annotated[UUID, Path(description="The Application's id.")]
InterviewId = Annotated[UUID, Path(description="The Interview's id.")]
AccessTokenId = Annotated[UUID, Path(description="The Access token's id.")]
ShareLinkId = Annotated[
    str, Path(description="The Share link's id: 10 URL-safe characters.", pattern=r"^[A-Za-z0-9_-]{10}$")
]


class ErrorMessage(BaseModel):
    detail: str = Field(description="What went wrong.", examples=["Application not found"])


class ApplicationCreate(BaseModel):
    """A new Application. Blank optional text is stored as null."""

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
    status: Status = Field(default="in_progress", description=STATUS)
    outcome: Outcome | None = Field(default=None, description=OUTCOME)
    done_on: date | None = Field(default=None, description=DONE_ON, examples=["2026-11-16"])
    outcome_note: OutcomeNote = Field(
        default=None, description=f"{OUTCOME_NOTE} Blank is stored as null.", examples=[EXAMPLE_OUTCOME_NOTE]
    )

    @model_validator(mode="after")
    def _outcome_matches_status(self) -> "ApplicationCreate":
        check_outcome(self.status, self.outcome)
        check_office_days(self.location, self.office_days)
        check_done(self.status, self.done_on, self.outcome_note, self.applied_on)
        return self


class InterviewAnswer(BaseModel):
    """Whether one Interview happened, sent with marking its Application Done (GLOSSARY.md, Abandoned)."""

    model_config = ConfigDict(extra="forbid")

    id: UUID = Field(description="One of this Application's Interviews.")
    at: InterviewAt | None = Field(description=INTERVIEW_ANSWER_AT, examples=["2026-11-20T17:00:00Z"])


def _distinct_answers(value: list[InterviewAnswer]) -> list[InterviewAnswer]:
    if len({answer.id for answer in value}) != len(value):
        raise ValueError("lists the same Interview twice")
    return value


InterviewAnswers = Annotated[
    list[InterviewAnswer], Field(max_length=INTERVIEWS_PER_APPLICATION_MAX), AfterValidator(_distinct_answers)
]


class ApplicationPatch(BaseModel):
    """Only the fields sent are changed; send null to clear an optional field.

    Setting the status to in_progress without an outcome clears the outcome, Done date, and Outcome note
    (reopening); setting it to done from in_progress without a done_on sets the Done date to today. Setting the
    location to anything but hybrid without office_days clears the office days. Marking an In Progress
    Application Done can say, in `interviews`, whether each Unscheduled Interview, or each one still dated after
    now, happened.
    """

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
    status: Status | None = Field(default=None, description=f"{STATUS} Cannot be cleared.", examples=["done"])
    outcome: Outcome | None = Field(default=None, description=OUTCOME, examples=["offer"])
    done_on: date | None = Field(default=None, description=DONE_ON, examples=["2026-11-16"])
    outcome_note: OutcomeNote = Field(
        default=None, description=f"{OUTCOME_NOTE} Blank is stored as null.", examples=[EXAMPLE_OUTCOME_NOTE]
    )
    interviews: InterviewAnswers | None = Field(
        default=None,
        description=INTERVIEW_ANSWERS,
        examples=[[{"id": "8a1f0c52-6f8e-4c43-9a5e-2b7d0e9b1c4d", "at": None}]],
    )

    @model_validator(mode="after")
    def _required_fields_not_cleared(self) -> "ApplicationPatch":
        for name in ("company", "title", "applied_on", "status", "interviews"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be cleared")
        return self


def check_outcome(status: str, outcome: str | None) -> None:
    if status == "done" and outcome is None:
        raise ValueError("outcome is required when the status is done")
    if status == "in_progress" and outcome is not None:
        raise ValueError("outcome is only for a done application")


def latest_done_on() -> date:
    """The latest Done date allowed: tomorrow in UTC, which is already today in the time zones ahead of it."""
    return datetime.now(UTC).date() + timedelta(days=1)


def check_done(status: str, done_on: date | None, outcome_note: str | None, applied_on: date | None) -> None:
    """The Done date and Outcome note are only for a Done Application; the date is between applying and today."""
    if status != "done":
        if done_on is not None:
            raise ValueError("done_on is only for a done application")
        if outcome_note is not None:
            raise ValueError("outcome_note is only for a done application")
        return
    if done_on is None:
        return
    if applied_on is not None and done_on < applied_on:
        raise ValueError("done_on cannot be before applied_on")
    if done_on > latest_done_on():
        raise ValueError("done_on cannot be in the future")


def check_office_days(location: str | None, office_days: int | None) -> None:
    if office_days is not None and location != "hybrid":
        raise ValueError("office_days is only for a hybrid location")


class Participant(BaseModel):
    """Someone from the company whom the job seeker meets (GLOSSARY.md). Belongs to one Application and can be
    in several of its Interviews."""

    id: UUID
    role: str = Field(description=PARTICIPANT_ROLE, examples=["Sr Director, Product"])
    name: str | None = Field(description=PARTICIPANT_NAME, examples=["Dana Lee"])


class ParticipantInput(BaseModel):
    """A Participant as an Interview sends them: one already on the Application, by `id`, or someone new."""

    model_config = ConfigDict(extra="forbid")

    id: UUID | None = Field(
        default=None,
        description=(
            "A Participant already on this Application. Omit for someone new. Their role and name become those "
            "sent, on every Interview they are in."
        ),
    )
    role: ParticipantRole = Field(description=PARTICIPANT_ROLE, examples=["Sr Director, Product"])
    name: ParticipantName = Field(default=None, description=f"{PARTICIPANT_NAME} Blank is stored as null.")


def _distinct_participants(value: list[ParticipantInput]) -> list[ParticipantInput]:
    ids = [p.id for p in value if p.id is not None]
    if len(ids) != len(set(ids)):
        raise ValueError("lists the same Participant twice")
    return value


Participants = Annotated[
    list[ParticipantInput],
    Field(min_length=1, max_length=PARTICIPANTS_PER_INTERVIEW_MAX),
    AfterValidator(_distinct_participants),
]
EXAMPLE_PARTICIPANTS = [{"role": "Recruiter", "name": "Dana Lee"}, {"role": "Engineering Manager", "name": None}]


class InterviewCreate(BaseModel):
    """A new Interview for an Application."""

    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory = Field(description=CATEGORY, examples=["system_design"])
    title: InterviewTitle = Field(description=INTERVIEW_TITLE, examples=[EXAMPLE_INTERVIEW_TITLE])
    at: InterviewAt | None = Field(description=AT_CREATE, examples=["2026-11-20T17:00:00Z"])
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
    """Only the fields sent are changed; send null for one of the Interview notes fields or `prep_notes` to clear it.

    Send `at: null` to make the Interview Unscheduled, or Abandoned on a Done Application. `participants`, when sent,
    replaces the Interview's Participants and needs at least one.
    """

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
        for field in ("category", "title", "participants"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be cleared")
        return self


class Interview(BaseModel):
    """One conversation in a company's hiring process, belonging to one Application."""

    id: UUID
    application_id: UUID = Field(description="The Application this Interview belongs to.")
    category: InterviewCategory = Field(description=CATEGORY, examples=["system_design"])
    title: str = Field(description=INTERVIEW_TITLE, examples=[EXAMPLE_INTERVIEW_TITLE])
    at: datetime | None = Field(description=AT, examples=["2026-11-20T17:00:00Z"])
    what_they_asked: str | None = Field(description=WHAT_THEY_ASKED, examples=[EXAMPLE_WHAT_THEY_ASKED])
    how_it_went: str | None = Field(description=HOW_IT_WENT, examples=[EXAMPLE_HOW_IT_WENT])
    takeaway: str | None = Field(description=TAKEAWAY, examples=[EXAMPLE_TAKEAWAY])
    prep_notes: str | None = Field(description=PREP_NOTES, examples=[EXAMPLE_PREP_NOTES])
    participants: list[Participant] = Field(
        description=(
            "Participants (GLOSSARY.md): who the job seeker meets, in the order they listed them. Empty for an "
            "Interview added before Bigfoot recorded Participants."
        )
    )
    completed: bool = Field(
        description=COMPLETED,
        examples=[False],
    )
    created_at: datetime
    updated_at: datetime


class Application(BaseModel):
    """One role at one company that the job seeker has applied to, with its Interviews."""

    id: UUID
    company: str = COMPANY
    title: str = TITLE
    posting_url: str | None = Field(description=POSTING_URL.description, examples=POSTING_URL.examples)
    location: Location | None = Field(description=LOCATION.description, examples=LOCATION.examples)
    office_days: int | None = Field(description=OFFICE_DAYS.description, examples=OFFICE_DAYS.examples)
    salary: str | None = Field(description=SALARY.description, examples=SALARY.examples)
    applied_on: date = Field(description="When the job seeker applied.", examples=["2026-11-02"])
    status: Status = Field(description=STATUS)
    outcome: Outcome | None = Field(description=OUTCOME)
    done_on: date | None = Field(description=DONE_ON, examples=["2026-11-16"])
    outcome_note: str | None = Field(description=OUTCOME_NOTE, examples=[EXAMPLE_OUTCOME_NOTE])
    interviews: list[Interview] = Field(description=INTERVIEW_ORDER_DESCRIPTION)
    is_waiting: bool = Field(description=WAITING)
    waiting_since: datetime | date | None = Field(
        description=(
            "While waiting: when the last dated, completed Interview happened (a timestamp), or else the "
            "applied date. Null when not waiting."
        ),
        examples=["2026-11-08T17:00:00Z"],
    )
    is_sample: bool = Field(description="A Sample Application that Bigfoot created for a new job seeker.")
    created_at: datetime
    updated_at: datetime


class AccessTokenCreate(BaseModel):
    """A new Access token. Only its name is chosen; it always expires a year after it is created."""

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
    """An Access token as returned once, when it is created."""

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
            f"The Passcode (GLOSSARY.md) a Viewer types to open the Share link: {PASSCODE_MIN_LENGTH} to "
            f"{PASSCODE_MAX_LENGTH} characters, kept exactly as sent. Bigfoot stores only an argon2id hash of it."
        ),
        examples=[EXAMPLE_PASSCODE],
    ),
    AfterValidator(_not_blank),
    AfterValidator(_no_control_characters),
]


class ShareLinkCreate(BaseModel):
    """A new Share link: who it's for and its Passcode. It always expires 7 days after it is created."""

    model_config = ConfigDict(extra="forbid")

    label: Annotated[RequiredText, AfterValidator(_no_control_characters)] = Field(
        max_length=SHARE_LINK_LABEL_MAX,
        description="Who the link is for, so the job seeker can tell their links apart. Only they see it.",
        examples=["Mom & Dad"],
    )
    passcode: Passcode
    shared_by: Annotated[RequiredText, AfterValidator(_no_control_characters)] = Field(
        max_length=SHARED_BY_MAX,
        description='The job seeker\'s name as their Viewers see it: "Shared by Wisam Zaghal".',
        examples=["Wisam Zaghal"],
    )


class PasscodeChange(BaseModel):
    """A Share link's new Passcode."""

    model_config = ConfigDict(extra="forbid")

    passcode: Passcode


class ShareLink(BaseModel):
    """A private link a job seeker makes so a Viewer can follow their search (GLOSSARY.md). Never
    includes the Passcode: Bigfoot stores only its hash."""

    id: str = Field(description="10 URL-safe characters: the link is `/journey/<id>`.", examples=["k7Qm2x9PaB"])
    label: str = Field(description="Who the link is for, as the job seeker wrote it.", examples=["Mom & Dad"])
    created_at: datetime
    passcode_set_at: datetime = Field(
        description="When the Passcode was last set: at creation, or by Change passcode.",
        examples=["2026-11-20T17:00:00Z"],
    )
    expires_at: datetime = Field(
        description="When the link stops working: 7 days after it was created or last renewed.",
        examples=["2026-11-27T17:00:00Z"],
    )
    last_opened_at: datetime | None = Field(
        description="When a Viewer last opened the link; null until one does.", examples=["2026-11-21T13:12:00Z"]
    )
    expired: bool = Field(
        description="Derived, never stored: `expires_at` has passed, so the link no longer opens.", examples=[False]
    )


class NewShareLink(ShareLink):
    """A Share link as returned when it is created or its Passcode changes: the one time the Passcode is shown."""

    passcode: str = Field(description="The Passcode, shown only in this response.", examples=[EXAMPLE_PASSCODE])


class PasscodeAttempt(BaseModel):
    """What a Viewer typed to open a Share link."""

    model_config = ConfigDict(extra="forbid")

    passcode: str = Field(max_length=PASSCODE_MAX_LENGTH, description="The Passcode as typed.")


class ViewerToken(BaseModel):
    """A Viewer's credential for one Share link, returned when the Passcode is right (docs/adr/0008)."""

    token: str = Field(description="Send as `Authorization: Bearer …` to read the Journey.")
    expires_at: datetime = Field(description="When the token stops working: when the Share link expires.")


class ShareLinkStatus(BaseModel):
    """What a Share link's Passcode page needs, before the Passcode is typed. Nothing else about the
    job seeker: the link id alone opens no more than this."""

    shared_by: str | None = Field(
        description="The job seeker's name as their Viewers see it; null for a link made before Bigfoot stored it.",
        examples=["Wisam Zaghal"],
    )
    expired: bool = Field(description="The link has expired: it opens again only once the job seeker renews it.")
    locked: bool = Field(
        description="5 wrong Passcodes were typed in the last 15 minutes, so none is accepted until they age out."
    )


class JourneyInterview(BaseModel):
    """An Interview as a Viewer sees it: what it is and when, never its notes."""

    model_config = ConfigDict(extra="forbid")

    category: InterviewCategory = Field(description=CATEGORY, examples=["hiring_manager"])
    title: str = Field(description=INTERVIEW_TITLE, examples=["Hiring Manager"])
    at: datetime | None = Field(description=AT, examples=["2026-11-24T19:00:00Z"])
    completed: bool = Field(description=COMPLETED, examples=[False])


class JourneyApplication(BaseModel):
    """An In Progress Application or an Offer as a Viewer sees it: no salary, job posting, Location, or notes."""

    model_config = ConfigDict(extra="forbid")

    company: str = COMPANY
    title: str = TITLE
    applied_on: date = Field(description="When the job seeker applied.", examples=["2026-11-02"])
    offer: bool = Field(description="Done with an Offer; otherwise the Application is In Progress.")
    is_waiting: bool = Field(description=WAITING)
    waiting_since: datetime | date | None = Field(
        description=(
            "While waiting: when the last completed Interview happened (a timestamp), or else the applied date. "
            "Null when not waiting."
        ),
        examples=["2026-11-08T17:00:00Z"],
    )
    interviews: list[JourneyInterview] = Field(description=INTERVIEW_ORDER_DESCRIPTION)


class Journey(BaseModel):
    """What a Viewer of a Share link sees (GLOSSARY.md, Journey; docs/adr/0008): the job seeker's In
    Progress Applications and Offers, when their other Done Applications' Interviews happened, and
    nothing the job seeker keeps private."""

    model_config = ConfigDict(extra="forbid")

    shared_by: str | None = Field(
        description="The job seeker's name as their Viewers see it; null for a link made before Bigfoot stored it.",
        examples=["Wisam Zaghal"],
    )
    applications: list[JourneyApplication] = Field(description="Oldest applied first.")
    other_completed_interviews: list[datetime] = Field(
        description=(
            "When each completed Interview of the other Done Applications, those without an Offer, happened, oldest "
            "first: for the count of Interviews completed this month (BIG-206). Nothing else of those Applications "
            "is sent."
        ),
        examples=[["2026-11-12T15:00:00Z"]],
    )


class Onboarding(BaseModel):
    samples_seeded: bool = Field(
        description="Whether this call gave the job seeker Sample Applications. True the first time only."
    )


class Health(BaseModel):
    status: Literal["ok"]


class JobSeeker(BaseModel):
    """Everything Bigfoot's database holds about the job seeker besides their Applications."""

    job_seeker_id: str = Field(description="The Google account id.")
    created_at: datetime = Field(description="When they first signed in: their account's created date.")
    samples_seeded_at: datetime | None = Field(
        description="When they received their Sample Applications; null until then."
    )
    last_seen_at: datetime = Field(description="When they last signed in.")
