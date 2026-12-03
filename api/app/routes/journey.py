"""A viewer's side of a share link (GLOSSARY.md, docs/adr/0008), which no job seeker signs: the link id and the
passcode are the only way in. Also the job seeker's own preview of the same journey, which they sign."""

from datetime import UTC, date, datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Request, status
from psycopg import Connection

from app.auth import SignedInJobSeekerId, ViewerOf, new_viewer_token, passcode_matches
from app.domain import is_completed, waiting_since
from app.models import (
    ErrorMessage,
    Journey,
    JourneyApplication,
    JourneyInterview,
    OtherCompletedInterview,
    PasscodeAttempt,
    ShareLinkId,
    ShareLinkStatus,
    ViewerToken,
)
from app.queries import pool
from app.responses import ACCOUNT_ONLY, TOO_MANY_REQUESTS, UNAUTHORIZED

router = APIRouter(prefix="/share-links/{share_link_id}", tags=["Journey"])
# The job seeker's own preview: an Account route like their share links, so web tokens only.
preview_router = APIRouter(
    prefix="/me", tags=["Share links"], responses={**UNAUTHORIZED, **ACCOUNT_ONLY, **TOO_MANY_REQUESTS}
)

# 5 wrong passcodes within 15 minutes lock the link until the oldest of them is 15 minutes old.
WRONG_TRIES_MAX = 5
WRONG_TRIES_WINDOW = "15 minutes"
# How stale last_opened_at may get, as for an access token's last_used_at.
LAST_OPENED_RESOLUTION = "1 minute"

NOT_ACTIVE = "This link isn't active"
EXPIRED = "This link has expired"
LOCKED = "Too many tries. Try again in 15 minutes."
WRONG = "That passcode didn't match"

NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorMessage, "description": "No share link has this id: it was stopped, or never made."}
}
GONE: dict[int | str, dict[str, Any]] = {
    410: {"model": ErrorMessage, "description": "The share link has expired. Renewing it opens it again."}
}


def _shared_by(name: str) -> str | None:
    return name or None


@router.get("", summary="Get a share link's status", responses=NOT_FOUND)
def get_status(request: Request, share_link_id: ShareLinkId) -> ShareLinkStatus:
    """What the passcode page shows: the job seeker's name, and whether the link has expired or is
    locked by wrong passcodes. Needs no token."""
    with pool(request).connection() as conn:
        row = conn.execute(
            f"""
            select shared_by, expires_at <= now() as expired,
                (select count(*) from share_link_wrong_tries t where t.share_link_id = s.id
                    and t.tried_at > now() - interval '{WRONG_TRIES_WINDOW}') >= %s as locked
            from share_links s where id = %s
            """,
            (WRONG_TRIES_MAX, share_link_id),
        ).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_ACTIVE)
    return ShareLinkStatus(shared_by=_shared_by(row["shared_by"]), expired=row["expired"], locked=row["locked"])


@router.post(
    "/viewer-token",
    summary="Open a share link with its passcode",
    responses={
        **NOT_FOUND,
        **GONE,
        401: {"model": ErrorMessage, "description": "The passcode is wrong. The try is counted."},
        423: {"model": ErrorMessage, "description": f"{WRONG_TRIES_MAX} wrong passcodes in {WRONG_TRIES_WINDOW}."},
    },
)
def open_share_link(request: Request, share_link_id: ShareLinkId, body: PasscodeAttempt) -> ViewerToken:
    """Check the passcode and return a viewer token for this share link, valid until it expires. The 5th wrong
    passcode within 15 minutes locks the link, even to the right one; tries on one link take turns, so the count
    is exact."""
    with pool(request).connection() as conn, conn.transaction():
        link = conn.execute(
            "select passcode_hash, passcode_version, expires_at, expires_at <= now() as expired"
            " from share_links where id = %s for update",
            (share_link_id,),
        ).fetchone()
        if link is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_ACTIVE)
        if link["expired"]:
            raise HTTPException(status.HTTP_410_GONE, EXPIRED)
        conn.execute(
            f"delete from share_link_wrong_tries where share_link_id = %s"
            f" and tried_at <= now() - interval '{WRONG_TRIES_WINDOW}'",
            (share_link_id,),
        )
        wrong = conn.execute(
            "select count(*) from share_link_wrong_tries where share_link_id = %s", (share_link_id,)
        ).fetchone()["count"]
        if wrong >= WRONG_TRIES_MAX:
            raise HTTPException(status.HTTP_423_LOCKED, LOCKED)
        matches = passcode_matches(link["passcode_hash"], body.passcode)
        if not matches:
            conn.execute("insert into share_link_wrong_tries (share_link_id) values (%s)", (share_link_id,))
    # Outside the transaction, so the wrong try is committed before the error goes back.
    if not matches:
        locked = wrong + 1 >= WRONG_TRIES_MAX
        raise HTTPException(
            status.HTTP_423_LOCKED if locked else status.HTTP_401_UNAUTHORIZED, LOCKED if locked else WRONG
        )
    token = new_viewer_token(
        request.app.state.settings.api_secret, share_link_id, link["passcode_version"], link["expires_at"]
    )
    return ViewerToken(token=token, expires_at=link["expires_at"])


@router.get(
    "/journey",
    summary="Read a share link's journey",
    responses={
        **NOT_FOUND,
        **GONE,
        401: {
            "model": ErrorMessage,
            "description": "No viewer token for this share link, or one issued before its passcode changed.",
        },
    },
)
def get_journey(request: Request, share_link_id: ShareLinkId, viewer: ViewerOf) -> Journey:
    """The job seeker's journey: Active applications, Offers, and when other Closed applications' interviews
    happened (with a company number, never a name). Salary, links, location, and notes are never read. Every
    request checks the link again, so stopping it, expiry, or a new passcode cuts the viewer off at once."""
    if viewer.share_link_id != share_link_id:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "This token is for another share link")
    with pool(request).connection() as conn:
        link = conn.execute(
            f"""
            with found as (
                select id, job_seeker_id, shared_by, passcode_version, last_opened_at,
                    expires_at <= now() as expired
                from share_links where id = %s
            ), touched as (
                update share_links set last_opened_at = now() from found
                where share_links.id = found.id and not found.expired and found.passcode_version = %s
                    and (found.last_opened_at is null
                         or found.last_opened_at < now() - interval '{LAST_OPENED_RESOLUTION}')
            )
            select job_seeker_id, shared_by, passcode_version, expired from found
            """,
            (share_link_id, viewer.passcode_version),
        ).fetchone()
        if link is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_ACTIVE)
        if link["expired"]:
            raise HTTPException(status.HTTP_410_GONE, EXPIRED)
        if link["passcode_version"] != viewer.passcode_version:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "The passcode has changed")
        return journey_of(conn, link["job_seeker_id"], _shared_by(link["shared_by"]))


@preview_router.get("/journey", summary="Preview the job seeker's journey")
def preview_journey(request: Request, job_seeker: SignedInJobSeekerId) -> Journey:
    """The journey every one of the job seeker's share links shows, read as the signed-in job seeker,
    so they can check what a viewer sees without a passcode, before making a link or after. It
    records no share link as opened. `shared_by` is null: Bigfoot stores the name only on a link."""
    with pool(request).connection() as conn:
        return journey_of(conn, job_seeker, None)


def journey_of(conn: Connection[dict[str, Any]], job_seeker_id: str, shared_by: str | None) -> Journey:
    """The one projection of a job seeker's applications into a journey, for a viewer and for the
    job seeker's own preview alike."""
    every = conn.execute(
        "select id, lower(trim(company)) as company, applied_on from applications where job_seeker_id = %s"
        " order by applied_on, created_at, id",
        (job_seeker_id,),
    ).fetchall()
    company_number = _company_numbers(every)
    applications = conn.execute(
        "select id, company, title, applied_on, outcome is not distinct from 'offer' as offer from applications"
        " where job_seeker_id = %s and (status = 'active' or outcome = 'offer')"
        " order by applied_on, created_at, id",
        (job_seeker_id,),
    ).fetchall()
    # An Offer's interviews with no date are Abandoned (GLOSSARY.md): they never took place, so a viewer
    # doesn't see them.
    interviews = conn.execute(
        "select application_id, category, title, at from interviews where application_id = any(%s)"
        " and (at is not null or application_id <> all(%s))"
        " order by at nulls last, created_at, id",
        ([a["id"] for a in applications], [a["id"] for a in applications if a["offer"]]),
    ).fetchall()
    other_completed = conn.execute(
        "select i.application_id, i.at from interviews i join applications a on a.id = i.application_id"
        " where a.job_seeker_id = %s and a.status = 'closed' and a.outcome is distinct from 'offer'"
        " and i.at <= now() order by i.at",
        (job_seeker_id,),
    ).fetchall()
    return Journey(
        shared_by=shared_by,
        first_applied_on=every[0]["applied_on"] if every else None,
        applications=_project(applications, interviews, company_number),
        other_completed_interviews=[
            OtherCompletedInterview(at=row["at"], company_number=company_number[row["application_id"]])
            for row in other_completed
        ],
    )


def _company_numbers(applications: list[dict[str, Any]]) -> dict[Any, int]:
    """Each application's company number: 1 for the first company applied to, then counting up, the same
    for every application to one company."""
    numbers: dict[str, int] = {}
    return {a["id"]: numbers.setdefault(a["company"], len(numbers) + 1) for a in applications}


def _project(
    applications: list[dict[str, Any]], interviews: list[dict[str, Any]], company_number: dict[Any, int]
) -> list[JourneyApplication]:
    now = datetime.now(UTC)
    by_application: dict[Any, list[JourneyInterview]] = {a["id"]: [] for a in applications}
    for i in interviews:
        by_application[i["application_id"]].append(
            JourneyInterview(category=i["category"], title=i["title"], at=i["at"], completed=is_completed(i["at"], now))
        )
    return [_application(a, by_application[a["id"]], company_number[a["id"]]) for a in applications]


def _application(row: dict[str, Any], interviews: list[JourneyInterview], company_number: int) -> JourneyApplication:
    waiting = not row["offer"] and all(i.completed for i in interviews)
    since: datetime | date | None = waiting_since([i.at for i in interviews], row["applied_on"]) if waiting else None
    return JourneyApplication(
        company=row["company"],
        company_number=company_number,
        title=row["title"],
        applied_on=row["applied_on"],
        offer=row["offer"],
        is_waiting=waiting,
        waiting_since=since,
        interviews=interviews,
    )
