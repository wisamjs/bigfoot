"""A job seeker's postings (GLOSSARY.md, docs/adr/0012): roles companies advertise that they have saved to apply
to. Mark applied turns one into an application with the same id."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from psycopg import sql

from app import from_link
from app.auth import JobSeekerId
from app.domain import APPLICATIONS_MAX, POSTINGS_MAX
from app.models import (
    Application,
    ErrorMessage,
    MarkApplied,
    Posting,
    PostingCreate,
    PostingFromLink,
    PostingId,
    PostingPatch,
    check_office_days,
    mark_applied_on,
)
from app.queries import COLUMNS, application_views, make_room, pool
from app.responses import POSTING_NOT_FOUND, TOO_MANY_REQUESTS, UNAUTHORIZED

router = APIRouter(prefix="/postings", tags=["Postings"], responses={**UNAUTHORIZED, **TOO_MANY_REQUESTS})

POSTING_COLUMNS = sql.SQL(
    "id, company, title, posting_url, location, office_days, salary, is_sample, created_at, updated_at"
)
# The fields a posting carries into the application Mark applied turns it into.
CARRIED = ("id", "job_seeker_id", "company", "title", "posting_url", "location", "office_days", "salary", "is_sample")
TOO_MANY = f"The job seeker already has {POSTINGS_MAX:,} postings, the most Bigfoot keeps."
NOT_FOUND = "Posting not found"


@router.get("", summary="List the job seeker's postings")
def list_postings(request: Request, job_seeker: JobSeekerId) -> list[Posting]:
    """Every posting of the job seeker, the most recently saved first."""
    with pool(request).connection() as conn:
        rows = conn.execute(
            sql.SQL("select {} from postings where job_seeker_id = %s order by created_at desc, id desc").format(
                POSTING_COLUMNS
            ),
            (job_seeker,),
        ).fetchall()
    return [Posting(**row) for row in rows]


@router.get("/{posting_id}", summary="Get a posting", responses=POSTING_NOT_FOUND)
def get_posting(request: Request, job_seeker: JobSeekerId, posting_id: PostingId) -> Posting:
    """One posting of the job seeker. Once it is marked applied, it is an application with the same id, and this
    is 404."""
    with pool(request).connection() as conn:
        row = conn.execute(
            sql.SQL("select {} from postings where id = %s and job_seeker_id = %s").format(POSTING_COLUMNS),
            (posting_id, job_seeker),
        ).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return Posting(**row)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Save a posting",
    responses={409: {"model": ErrorMessage, "description": TOO_MANY}},
)
def create_posting(request: Request, job_seeker: JobSeekerId, body: PostingCreate) -> Posting:
    """Save a posting for the job seeker. The number of postings is capped (409)."""
    return _insert(request, job_seeker, body.model_dump(exclude_none=True))


@router.post(
    "/from-link",
    status_code=status.HTTP_201_CREATED,
    response_model=Posting,
    summary="Save a posting from its posting link",
    description=(
        "Read a posting on Ashby or Greenhouse and save it in one step: its company, title, location (when its "
        "workplace type gives one), and pay range, and its link in plain form as the posting link."
        + from_link.DESCRIPTION
    ),
    responses=from_link.responses(TOO_MANY),
)
def create_posting_from_link(
    request: Request,
    job_seeker: JobSeekerId,
    body: PostingFromLink,
    read_posting: Annotated[from_link.PostingReader, Depends(from_link.posting_reader)],
) -> Any:
    details = from_link.details(body, read_posting)
    if not isinstance(details, dict):
        return details
    return _insert(request, job_seeker, details)


def _insert(request: Request, job_seeker: str, values: dict[str, Any]) -> Posting:
    """Saves the posting, unless the job seeker already has the most Bigfoot keeps (409)."""
    values = {**values, "job_seeker_id": job_seeker}
    query = sql.SQL("insert into postings ({}) values ({}) returning {}").format(
        sql.SQL(", ").join(map(sql.Identifier, values)),
        sql.SQL(", ").join(sql.Placeholder() * len(values)),
        POSTING_COLUMNS,
    )
    with pool(request).connection() as conn, conn.transaction():
        # Serializes this job seeker's saves, so concurrent requests can't pass the count together.
        conn.execute("select pg_advisory_xact_lock(hashtext(%s))", (f"postings:{job_seeker}",))
        count = conn.execute("select count(*) from postings where job_seeker_id = %s", (job_seeker,)).fetchone()[
            "count"
        ]
        if count >= POSTINGS_MAX:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"You have {POSTINGS_MAX:,} postings, the most Bigfoot keeps. Delete one to save another.",
            )
        return Posting(**conn.execute(query, list(values.values())).fetchone())


@router.patch(
    "/{posting_id}",
    summary="Edit a posting",
    responses={
        **POSTING_NOT_FOUND,
        422: {
            "description": (
                "The body is invalid (a list of field errors), or the change would leave office days on a "
                "location that isn't Hybrid (a message)."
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
def update_posting(request: Request, job_seeker: JobSeekerId, posting_id: PostingId, body: PostingPatch) -> Posting:
    """Change some of a posting's fields. Only the fields sent change. Setting the location to anything but
    `hybrid` clears its office days."""
    changes = body.model_dump(exclude_unset=True)
    if "location" in changes and changes["location"] != "hybrid":
        changes.setdefault("office_days", None)
    with pool(request).connection() as conn, conn.transaction():
        current = conn.execute(
            "select location, office_days from postings where id = %s and job_seeker_id = %s for update",
            (posting_id, job_seeker),
        ).fetchone()
        if current is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
        merged = {**current, **changes}
        try:
            check_office_days(merged["location"], merged["office_days"])
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        assignments = [sql.SQL("{} = %s").format(sql.Identifier(name)) for name in changes]
        assignments.append(sql.SQL("updated_at = now()"))
        row = conn.execute(
            sql.SQL("update postings set {} where id = %s returning {}").format(
                sql.SQL(", ").join(assignments), POSTING_COLUMNS
            ),
            [*changes.values(), posting_id],
        ).fetchone()
    return Posting(**row)


@router.post(
    "/{posting_id}/apply",
    status_code=status.HTTP_201_CREATED,
    summary="Mark a posting applied",
    responses={
        **POSTING_NOT_FOUND,
        409: {
            "model": ErrorMessage,
            "description": f"The job seeker already has {APPLICATIONS_MAX:,} applications, the most Bigfoot keeps.",
        },
        422: {
            "description": "The body is invalid (a list of field errors), or `applied_on` is in the future.",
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
def mark_applied(request: Request, job_seeker: JobSeekerId, posting_id: PostingId, body: MarkApplied) -> Application:
    """Mark applied (GLOSSARY.md, posting): turn the posting into an In progress application with the same id,
    everything the posting had, and the applied date sent, or today. The posting is gone afterwards, in the same
    transaction, and it never comes back."""
    try:
        applied_on = mark_applied_on(body.applied_on)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    with pool(request).connection() as conn, conn.transaction():
        make_room(conn, job_seeker)
        posting = conn.execute(
            sql.SQL("delete from postings where id = %s and job_seeker_id = %s returning {}").format(
                sql.SQL(", ").join(map(sql.Identifier, CARRIED))
            ),
            (posting_id, job_seeker),
        ).fetchone()
        if posting is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
        values = {**posting, "applied_on": applied_on, "status": "in_progress"}
        row = conn.execute(
            sql.SQL("insert into applications ({}) values ({}) returning {}").format(
                sql.SQL(", ").join(map(sql.Identifier, values)),
                sql.SQL(", ").join(sql.Placeholder() * len(values)),
                COLUMNS,
            ),
            list(values.values()),
        ).fetchone()
        return application_views(conn, [row])[0]


@router.delete(
    "/{posting_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a posting",
    responses=POSTING_NOT_FOUND,
)
def delete_posting(request: Request, job_seeker: JobSeekerId, posting_id: PostingId) -> None:
    """Delete a posting the job seeker has given up on. Sample postings can be deleted like any other."""
    with pool(request).connection() as conn:
        deleted = conn.execute(
            "delete from postings where id = %s and job_seeker_id = %s", (posting_id, job_seeker)
        ).rowcount
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
