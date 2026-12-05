"""A job seeker's applications."""

from datetime import UTC, date, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from psycopg import sql

from app import from_link
from app.auth import JobSeekerId
from app.domain import APPLICATIONS_MAX
from app.models import (
    FUTURE_ON_CLOSED,
    Application,
    ApplicationCreate,
    ApplicationFromLink,
    ApplicationId,
    ApplicationPatch,
    ErrorMessage,
    InterviewAnswer,
    check_closed,
    check_office_days,
    check_outcome,
)
from app.queries import COLUMNS, application_views, make_room, pool
from app.responses import APPLICATION_NOT_FOUND, TOO_MANY_REQUESTS, UNAUTHORIZED

router = APIRouter(prefix="/applications", tags=["Applications"], responses={**UNAUTHORIZED, **TOO_MANY_REQUESTS})


TOO_MANY = f"The job seeker already has {APPLICATIONS_MAX:,} applications, the most Bigfoot keeps."


def _closed_today(applied_on: date | None) -> date | None:
    """The closed date of an application closed now: today, unless it was applied for after today (then none)."""
    today = datetime.now(UTC).date()
    return today if applied_on is None or applied_on <= today else None


def _settle_status(changes: dict[str, Any], current: dict[str, Any]) -> None:
    """Reopening clears the outcome, cause, closed date, and outcome note; closing without a closed date dates it today.
    Leaving Hybrid clears the office days. Only what the change doesn't send itself."""
    status = changes.get("status")
    if status == "active":
        for name in ("outcome", "cause", "closed_on", "outcome_note"):
            changes.setdefault(name, None)
    elif status == "closed" and current["status"] != "closed" and "closed_on" not in changes:
        changes["closed_on"] = _closed_today(changes.get("applied_on", current["applied_on"]))
    if "location" in changes and changes["location"] != "hybrid":
        changes.setdefault("office_days", None)


def _settle_interviews(conn: Any, application_id: Any, answers: list[InterviewAnswer], now: datetime) -> None:
    """Closing (docs/adr/0014): each answer dates its interview, keeps its date, or makes it Cancelled; an interview
    still ahead that no answer covers becomes Cancelled, and no date is cleared. 422 for another application's
    interview, and for a future date that isn't the one the interview already has."""
    saved = {
        row["id"]: row
        for row in conn.execute(
            "select id, at, cancelled from interviews where application_id = %s for update", (application_id,)
        ).fetchall()
    }
    changes: dict[Any, dict[str, Any]] = {}
    for answer in answers:
        interview = saved.get(answer.id)
        if interview is None:
            raise HTTPException(422, "interviews lists an interview that isn't this application's.")
        if answer.cancelled:
            changes[answer.id] = {"cancelled": True}
            continue
        if answer.at is not None and answer.at > now and answer.at != interview["at"]:
            raise HTTPException(422, FUTURE_ON_CLOSED)
        changes[answer.id] = {"at": answer.at, "cancelled": False}
    for interview_id, interview in saved.items():
        still_ahead = interview["at"] is None or interview["at"] > now
        if interview_id not in changes and still_ahead and not interview["cancelled"]:
            changes[interview_id] = {"cancelled": True}
    for interview_id, change in changes.items():
        if any(saved[interview_id][name] != value for name, value in change.items()):
            assignments = sql.SQL(", ").join(sql.SQL("{} = %s").format(sql.Identifier(name)) for name in change)
            conn.execute(
                sql.SQL("update interviews set {}, updated_at = now() where id = %s").format(assignments),
                [*change.values(), interview_id],
            )


def _check(application: dict[str, Any]) -> None:
    """The rules between fields, on the application as the change would leave it: 422 when one is broken."""
    try:
        check_outcome(application["status"], application["outcome"], application["cause"])
        check_office_days(application["location"], application["office_days"])
        check_closed(
            application["status"], application["closed_on"], application["outcome_note"], application["applied_on"]
        )
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@router.get("", summary="List the job seeker's applications")
def list_applications(request: Request, job_seeker: JobSeekerId) -> list[Application]:
    """Every application of the job seeker, oldest first, each with its interviews and Waiting data."""
    with pool(request).connection() as conn, conn.transaction():
        rows = conn.execute(
            sql.SQL("select {} from applications where job_seeker_id = %s order by created_at, id").format(COLUMNS),
            (job_seeker,),
        ).fetchall()
        return application_views(conn, rows)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Add an application",
    responses={409: {"model": ErrorMessage, "description": TOO_MANY}},
)
def create_application(request: Request, job_seeker: JobSeekerId, body: ApplicationCreate) -> Application:
    """Add an application for the job seeker. It starts Active with no interviews unless the body
    says otherwise; a Closed application needs an outcome, and its closed date is today unless one is sent. The
    number of applications is capped (409)."""
    return _insert(request, job_seeker, body)


def _insert(request: Request, job_seeker: str, body: ApplicationCreate) -> Application:
    """Adds the application, unless the job seeker already has the most Bigfoot keeps (409)."""
    values = body.model_dump(exclude_none=True)
    if body.status == "closed" and body.closed_on is None and (closed_on := _closed_today(body.applied_on)):
        values["closed_on"] = closed_on
    values["job_seeker_id"] = job_seeker
    query = sql.SQL("insert into applications ({}) values ({}) returning {}").format(
        sql.SQL(", ").join(map(sql.Identifier, values)),
        sql.SQL(", ").join(sql.Placeholder() * len(values)),
        COLUMNS,
    )
    with pool(request).connection() as conn, conn.transaction():
        make_room(conn, job_seeker)
        row = conn.execute(query, list(values.values())).fetchone()
        return application_views(conn, [row])[0]


@router.post(
    "/from-link",
    status_code=status.HTTP_201_CREATED,
    response_model=Application,
    summary="Add an application from its posting link",
    description=(
        "Read a posting on Ashby or Greenhouse and add it as an Active application in one step: the "
        "posting's company, title, location (when its workplace type gives one), and pay range, and its link in "
        "plain form as the posting link." + from_link.DESCRIPTION
    ),
    responses=from_link.responses(TOO_MANY),
)
def create_application_from_link(
    request: Request,
    job_seeker: JobSeekerId,
    body: ApplicationFromLink,
    read_posting: Annotated[from_link.PostingReader, Depends(from_link.posting_reader)],
) -> Any:
    details = from_link.details(body, read_posting)
    if not isinstance(details, dict):
        return details
    return _insert(request, job_seeker, ApplicationCreate(**details, applied_on=body.applied_on, source=body.source))


@router.patch(
    "/{application_id}",
    summary="Edit an application",
    responses={
        **APPLICATION_NOT_FOUND,
        422: {
            "description": (
                "The body is invalid (a list of field errors), or the change would leave a Closed "
                "application without an outcome, an Active one with an outcome, a cause, a closed date, or an "
                "outcome note, a cause that doesn't go with the outcome, a closed date before the applied date, or "
                "office days on a location that isn't Hybrid; or `interviews` is sent without closing an Active "
                "application, lists an interview of another application, or gives one a date in the future (a "
                "message)."
            ),
            "content": {
                "application/json": {
                    "schema": {
                        "anyOf": [
                            {"$ref": "#/components/schemas/HTTPValidationError"},
                            {"$ref": "#/components/schemas/ErrorMessage"},
                        ]
                    }
                }
            },
        },
    },
)
def update_application(
    request: Request, job_seeker: JobSeekerId, application_id: ApplicationId, body: ApplicationPatch
) -> Application:
    """Change some of an application's fields and return it with its interviews (ApplicationPatch has each field's
    rules). `closed` needs an outcome, sent now or already set; the `interviews` it can send are applied in the same
    transaction, and an interview still ahead that they leave out becomes Cancelled, with its date kept.
    """
    changes = body.model_dump(exclude_unset=True, exclude={"interviews"})
    answers = body.interviews if "interviews" in body.model_fields_set else None
    with pool(request).connection() as conn, conn.transaction():
        current = conn.execute(
            "select status, outcome, cause, closed_on, outcome_note, applied_on, location, office_days"
            " from applications where id = %s and job_seeker_id = %s for update",
            (application_id, job_seeker),
        ).fetchone()
        if current is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
        closing = changes.get("status") == "closed" and current["status"] != "closed"
        if answers is not None and not closing:
            raise HTTPException(422, "interviews is only sent when closing an Active application.")
        _settle_status(changes, current)
        _check({**current, **changes})
        assignments = [sql.SQL("{} = %s").format(sql.Identifier(name)) for name in changes]
        assignments.append(sql.SQL("updated_at = now()"))
        row = conn.execute(
            sql.SQL("update applications set {} where id = %s returning {}").format(
                sql.SQL(", ").join(assignments), COLUMNS
            ),
            [*changes.values(), application_id],
        ).fetchone()
        if closing:
            _settle_interviews(conn, application_id, answers or [], datetime.now(UTC))
        return application_views(conn, [row])[0]


@router.delete(
    "/{application_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an application",
    responses=APPLICATION_NOT_FOUND,
)
def delete_application(request: Request, job_seeker: JobSeekerId, application_id: ApplicationId) -> None:
    """Delete an application and all of its interviews. Sample applications can be deleted like any other."""
    with pool(request).connection() as conn:
        deleted = conn.execute(
            "delete from applications where id = %s and job_seeker_id = %s", (application_id, job_seeker)
        ).rowcount
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
