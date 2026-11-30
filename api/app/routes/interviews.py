"""The interviews of an application."""

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request, status
from psycopg import sql

from app.auth import JobSeekerId
from app.domain import INTERVIEWS_PER_APPLICATION_MAX
from app.models import (
    SHORTLISTED_INTERVIEW,
    ApplicationId,
    ErrorMessage,
    Interview,
    InterviewCreate,
    InterviewId,
    InterviewPatch,
    check_done_interview_at,
    check_unscheduled,
)
from app.participants import prune_participants, set_participants
from app.queries import INTERVIEW_COLUMNS, INTERVIEW_ORDER, interview_views, owned, pool
from app.responses import APPLICATION_NOT_FOUND, INTERVIEW_NOT_FOUND, TOO_MANY_REQUESTS, UNAUTHORIZED

router = APIRouter(
    prefix="/applications/{application_id}/interviews",
    tags=["Interviews"],
    responses={**UNAUTHORIZED, **INTERVIEW_NOT_FOUND, **TOO_MANY_REQUESTS},
)


@router.get(
    "",
    summary="List an application's interviews",
    responses={404: {"model": ErrorMessage, "description": APPLICATION_NOT_FOUND[404]["description"]}},
)
def list_interviews(request: Request, job_seeker: JobSeekerId, application_id: ApplicationId) -> list[Interview]:
    """The application's interviews, ordered by date."""
    with pool(request).connection() as conn, conn.transaction():
        owned(conn, job_seeker, application_id)
        rows = conn.execute(
            sql.SQL("select {} from interviews where application_id = %s {}").format(
                INTERVIEW_COLUMNS, INTERVIEW_ORDER
            ),
            (application_id,),
        ).fetchall()
        return interview_views(conn, rows, datetime.now(UTC))


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Add an interview",
    responses={
        404: {"model": ErrorMessage, "description": APPLICATION_NOT_FOUND[404]["description"]},
        409: {
            "model": ErrorMessage,
            "description": (
                f"The application already has {INTERVIEWS_PER_APPLICATION_MAX} interviews, the most it can have."
            ),
        },
    },
)
def create_interview(
    request: Request, job_seeker: JobSeekerId, application_id: ApplicationId, body: InterviewCreate
) -> Interview:
    """Add an interview to an application. The category, title, `at`, and at least one participant are
    required; `at: null` adds an Unscheduled interview (docs/adr/0009). A Done application's new interview needs a
    date in the past, and a Shortlisted application can't have one (422).
    Categories and titles can repeat, and interview notes and prep notes are optional. A participant sent by
    `id` must be one of the application's (422). The number of interviews per application is capped (409)."""
    with pool(request).connection() as conn, conn.transaction():
        application_status = owned(conn, job_seeker, application_id, lock=True)
        _check_at(application_status, body.at, creating=True)
        count = conn.execute("select count(*) from interviews where application_id = %s", (application_id,)).fetchone()[
            "count"
        ]
        if count >= INTERVIEWS_PER_APPLICATION_MAX:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"This application has {INTERVIEWS_PER_APPLICATION_MAX} interviews, the most it can have. "
                "Delete one to add another.",
            )
        row = conn.execute(
            sql.SQL(
                "insert into interviews (application_id, category, title, at, what_they_asked, how_it_went, takeaway,"
                " prep_notes) values (%s, %s, %s, %s, %s, %s, %s, %s) returning {}"
            ).format(INTERVIEW_COLUMNS),
            (
                application_id,
                body.category,
                body.title,
                body.at,
                body.what_they_asked,
                body.how_it_went,
                body.takeaway,
                body.prep_notes,
            ),
        ).fetchone()
        set_participants(conn, application_id, row["id"], body.participants)
        return interview_views(conn, [row], datetime.now(UTC))[0]


@router.patch("/{interview_id}", summary="Edit an interview")
def update_interview(
    request: Request,
    job_seeker: JobSeekerId,
    application_id: ApplicationId,
    interview_id: InterviewId,
    body: InterviewPatch,
) -> Interview:
    """Change an interview's category, title, date, interview notes, prep notes, or participants.

    Only the fields sent change; send null for `what_they_asked`, `how_it_went`, `takeaway` or `prep_notes` to
    clear it. The category and title can't be cleared. `at: null` makes the interview Unscheduled, or, on a Done
    application, Abandoned (GLOSSARY.md), where a date in the future is refused (422). `participants` replaces
    the interview's participants: at least one, and a participant left in no interview is deleted. An `id` that
    isn't one of the application's participants is refused (422).
    """
    changes = body.model_dump(exclude_unset=True, exclude={"participants"})
    assignments = [sql.SQL("{} = %s").format(sql.Identifier(name)) for name in changes]
    assignments.append(sql.SQL("updated_at = now()"))
    with pool(request).connection() as conn, conn.transaction():
        application_status = owned(conn, job_seeker, application_id)
        if "at" in changes:
            _check_at(application_status, changes["at"])
        row = conn.execute(
            sql.SQL("update interviews set {} where id = %s and application_id = %s returning {}").format(
                sql.SQL(", ").join(assignments), INTERVIEW_COLUMNS
            ),
            [*changes.values(), interview_id, application_id],
        ).fetchone()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")
        if body.participants is not None:
            set_participants(conn, application_id, interview_id, body.participants)
        return interview_views(conn, [row], datetime.now(UTC))[0]


@router.delete("/{interview_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete an interview")
def delete_interview(
    request: Request, job_seeker: JobSeekerId, application_id: ApplicationId, interview_id: InterviewId
) -> None:
    """Delete an interview, for example a cancelled one, and its interview notes and prep notes with it, and
    its participants who are in no other interview."""
    with pool(request).connection() as conn, conn.transaction():
        owned(conn, job_seeker, application_id)
        deleted = conn.execute(
            "delete from interviews where id = %s and application_id = %s", (interview_id, application_id)
        ).rowcount
        prune_participants(conn, application_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")


def _check_at(application_status: str, at: datetime | None, *, creating: bool = False) -> None:
    """A Shortlisted application has no interviews; a new interview is Unscheduled only on an In progress
    application; a Done one's dates are in the past."""
    if application_status == "shortlisted":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, SHORTLISTED_INTERVIEW)
    try:
        if creating:
            check_unscheduled(application_status, at)
        check_done_interview_at(application_status, at, datetime.now(UTC))
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
