"""The interviews of an application."""

from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request, status
from psycopg import sql

from app.auth import JobSeekerId
from app.domain import INTERVIEWS_PER_APPLICATION_MAX
from app.models import (
    ApplicationId,
    ErrorMessage,
    Interview,
    InterviewCreate,
    InterviewId,
    InterviewPatch,
    check_closed_interview,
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
    """Add an interview to an application, with a category, a title, `at`, and at least one participant. A Closed
    application's needs a past date unless it is Cancelled (422). A participant sent by `id` must be the
    application's (422), and the number of interviews per application is capped (409)."""
    with pool(request).connection() as conn, conn.transaction():
        application_status = owned(conn, job_seeker, application_id, lock=True)
        _check_closed(application_status, body.at, body.cancelled)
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
                "insert into interviews (application_id, category, title, at, cancelled, what_they_asked, how_it_went,"
                " takeaway, prep_notes) values (%s, %s, %s, %s, %s, %s, %s, %s, %s) returning {}"
            ).format(INTERVIEW_COLUMNS),
            (
                application_id,
                body.category,
                body.title,
                body.at,
                body.cancelled,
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
    """Change an interview's fields (InterviewPatch has each one's rules). A Closed application's interview that isn't
    Cancelled needs a past date (422), a participant left in no interview is deleted, and an `id` that isn't one of
    the application's participants is refused (422). Cancelling never changes the date."""
    changes = body.model_dump(exclude_unset=True, exclude={"participants"})
    assignments = [sql.SQL("{} = %s").format(sql.Identifier(name)) for name in changes]
    assignments.append(sql.SQL("updated_at = now()"))
    with pool(request).connection() as conn, conn.transaction():
        application_status = owned(conn, job_seeker, application_id)
        if "at" in changes or "cancelled" in changes:
            saved = conn.execute(
                "select at, cancelled from interviews where id = %s and application_id = %s for update",
                (interview_id, application_id),
            ).fetchone()
            if saved is None:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")
            after = {**saved, **changes}
            _check_closed(application_status, after["at"], after["cancelled"])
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
    """Delete an interview added by mistake, and its interview notes and prep notes with it, and its participants who
    are in no other interview. One that was called off is Cancelled instead (docs/adr/0014)."""
    with pool(request).connection() as conn, conn.transaction():
        owned(conn, job_seeker, application_id)
        deleted = conn.execute(
            "delete from interviews where id = %s and application_id = %s", (interview_id, application_id)
        ).rowcount
        prune_participants(conn, application_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")


def _check_closed(application_status: str, at: datetime | None, cancelled: bool) -> None:
    """A Closed application's interview, as the change leaves it, took place in the past or is Cancelled."""
    try:
        check_closed_interview(application_status, at, cancelled, datetime.now(UTC))
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
