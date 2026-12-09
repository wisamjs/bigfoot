"""Bigfoot's MCP server at `/mcp`: tools that only read, which a job seeker's own Claude calls with one of their
access tokens (GLOSSARY.md). It runs stateless and answers in JSON rather than an SSE stream, so each request stands
alone on a Vercel serverless function, with no session to keep between them.
"""

import inspect
from collections import Counter
from datetime import UTC, date, datetime
from typing import Any, get_args
from uuid import UUID

import anyio.to_thread
from fastapi import HTTPException, status
from fastapi.responses import JSONResponse
from mcp.server.mcpserver import Context, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.streamable_http_manager import StreamableHTTPASGIApp
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations
from pydantic import BaseModel, Field
from starlette.requests import Request
from starlette.types import Receive, Scope, Send

from app.auth import mcp_job_seeker_id
from app.domain import InterviewCategory, Outcome, Status
from app.models import (
    CATEGORY,
    INTERVIEW_TITLE,
    OUTCOME,
    STATUS,
    WAITING,
    Application,
    Interview,
    Participant,
)
from app.queries import job_seeker_application, job_seeker_applications

PATH = "/mcp"

INSTRUCTIONS = """\
Bigfoot tracks one job seeker's search: the applications they've sent, and each application's interviews.
These tools read only that job seeker's data, and never change it.

Terms (Bigfoot's glossary):
- An application is one role at one company that the job seeker applied to. Its status is `active` (Active, still in
  progress) or `closed` (Closed). A Closed application has an outcome: `offer` (Offer) or `no_offer` (No offer).
- An interview is one conversation in a company's hiring process. Its interview category says what it assesses,
  such as `technical` (Technical) or `system_design` (System design). Its round number is its place among its
  application's interviews by date, from 1.
- An interview is Completed once its date has passed, Scheduled while its date is ahead, Unscheduled while it has no
  date yet, and Cancelled when it was called off.
- Participants are the people from the company the job seeker meets in an interview, each a role and maybe a name.
- Interview notes are what the job seeker wrote after an interview: what they asked, how it went, and a takeaway for
  next time. Prep notes are what they wrote to prepare for it.
- An Active application is Waiting when it has no interview ahead: the job seeker is waiting to hear back.

Write a value as its label, such as "Active", "No offer", or "System design", never as `no_offer`.
"""

ROUND_NUMBER = (
    "Round number: the interview's place among its application's interviews by date, from 1. Unscheduled "
    "interviews come after every dated one."
)
READ_ONLY = ToolAnnotations(read_only_hint=True, destructive_hint=False, idempotent_hint=True, open_world_hint=False)


class UpcomingInterview(BaseModel):
    """A Scheduled interview still ahead, with its application."""

    interview_id: UUID
    application_id: UUID
    company: str = Field(description="The company the application is with.")
    role: str = Field(description="The application's job title.")
    title: str = Field(description=INTERVIEW_TITLE)
    category: InterviewCategory = Field(description=CATEGORY)
    at: datetime = Field(description="When the interview is, in UTC.")
    round_number: int = Field(description=ROUND_NUMBER)
    participants: list[Participant] = Field(description="Who the job seeker meets, in the order they listed them.")


class ApplicationSummary(BaseModel):
    """An application without its interviews: get_application has those."""

    id: UUID
    company: str
    title: str = Field(description="The role's job title.")
    status: Status = Field(description=STATUS)
    outcome: Outcome | None = Field(description=OUTCOME)
    applied_on: date
    closed_on: date | None
    is_waiting: bool = Field(description=WAITING)
    completed_interviews: int = Field(description="How many of its interviews are Completed.")
    next_interview_at: datetime | None = Field(description="When its soonest Scheduled interview ahead is, if any.")


class RoundInterview(Interview):
    round_number: int = Field(description=ROUND_NUMBER)


class ApplicationDetail(Application):
    interviews: list[RoundInterview] = Field(description="Its interviews, by round number.")


class InterviewCounts(BaseModel):
    completed: int = 0
    scheduled: int = Field(default=0, description="Scheduled and still ahead.")
    unscheduled: int = 0
    cancelled: int = 0


class Counts(BaseModel):
    applications_by_status: dict[Status, int]
    applications_by_outcome: dict[Outcome, int] = Field(description="Closed applications only.")
    interviews_by_category: dict[InterviewCategory, InterviewCounts]


def _job_seeker(ctx: Context) -> tuple[Request, str]:
    """The HTTP request this tool call came in on, and the job seeker Authenticated found on it."""
    request = ctx.request_context.request
    return request, request.state.job_seeker


def _applications(ctx: Context) -> list[Application]:
    request, job_seeker = _job_seeker(ctx)
    with request.app.state.pool.connection() as conn, conn.transaction():
        return job_seeker_applications(conn, job_seeker)


def _is_ahead(interview: Interview, now: datetime) -> bool:
    return not interview.cancelled and interview.at is not None and interview.at > now


def upcoming_interviews(ctx: Context) -> list[UpcomingInterview]:
    """The job seeker's Scheduled interviews from now on, soonest first, each with its application's company and
    role, its date, interview category, round number, and participants. Unscheduled and Cancelled interviews are left
    out."""
    now = datetime.now(UTC)
    upcoming = [
        UpcomingInterview(
            interview_id=interview.id,
            application_id=application.id,
            company=application.company,
            role=application.title,
            title=interview.title,
            category=interview.category,
            at=interview.at,
            round_number=round_number,
            participants=interview.participants,
        )
        for application in _applications(ctx)
        for round_number, interview in enumerate(application.interviews, start=1)
        if _is_ahead(interview, now)
    ]
    return sorted(upcoming, key=lambda interview: interview.at)


def list_applications(
    ctx: Context,
    status: Status | None = None,
    company: str | None = None,
) -> list[ApplicationSummary]:
    """The job seeker's applications, oldest first, without their interviews. `status` keeps only Active (`active`)
    or Closed (`closed`) applications; `company` keeps those whose company contains it, ignoring case."""
    now = datetime.now(UTC)
    needle = company.casefold() if company else None
    return [
        ApplicationSummary(
            **application.model_dump(include=set(ApplicationSummary.model_fields)),
            completed_interviews=sum(interview.completed for interview in application.interviews),
            next_interview_at=min(
                (interview.at for interview in application.interviews if _is_ahead(interview, now)), default=None
            ),
        )
        for application in _applications(ctx)
        if (status is None or application.status == status)
        and (needle is None or needle in application.company.casefold())
    ]


def get_application(ctx: Context, application_id: UUID) -> ApplicationDetail:
    """One of the job seeker's applications, by the id list_applications or upcoming_interviews gives, with all of
    its interviews by round number: each with its participants, interview notes (what they asked, how it went, and
    the takeaway for next time), and prep notes."""
    request, job_seeker = _job_seeker(ctx)
    with request.app.state.pool.connection() as conn, conn.transaction():
        application = job_seeker_application(conn, job_seeker, application_id)
    if application is None:
        raise ToolError("Application not found")
    return ApplicationDetail(
        **application.model_dump(exclude={"interviews"}),
        interviews=[
            RoundInterview(**interview.model_dump(), round_number=round_number)
            for round_number, interview in enumerate(application.interviews, start=1)
        ],
    )


def counts(ctx: Context) -> Counts:
    """How many of the job seeker's applications are Active and Closed, how many Closed ones got an Offer and No
    offer, and how many interviews of each interview category are Completed, Scheduled, Unscheduled, or Cancelled.
    The Completed ones are the interviews the job seeker has had."""
    now = datetime.now(UTC)
    applications = _applications(ctx)
    interviews: dict[InterviewCategory, InterviewCounts] = {
        category: InterviewCounts() for category in get_args(InterviewCategory)
    }
    for interview in (interview for application in applications for interview in application.interviews):
        tally = interviews[interview.category]
        if interview.cancelled:
            tally.cancelled += 1
        elif interview.completed:
            tally.completed += 1
        elif _is_ahead(interview, now):
            tally.scheduled += 1
        else:
            tally.unscheduled += 1
    statuses = Counter(application.status for application in applications)
    outcomes = Counter(application.outcome for application in applications if application.outcome)
    return Counts(
        applications_by_status={status: statuses[status] for status in get_args(Status)},
        applications_by_outcome={outcome: outcomes[outcome] for outcome in get_args(Outcome)},
        interviews_by_category=interviews,
    )


TOOLS = (upcoming_interviews, list_applications, get_application, counts)


def create_server() -> MCPServer[Any]:
    """The server with its tools, and the session manager that `Authenticated` hands requests to; the app's lifespan
    runs `server.session_manager`."""
    server = MCPServer("Bigfoot", instructions=INSTRUCTIONS, log_level="WARNING")
    for tool in TOOLS:
        server.add_tool(tool, description=inspect.cleandoc(tool.__doc__ or ""), annotations=READ_ONLY)
    # The SDK's DNS rebinding protection is for servers on localhost; this one is public and checks a token instead.
    server.streamable_http_app(
        stateless_http=True,
        json_response=True,
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )
    return server


class Authenticated:
    """The `/mcp` route: refuses a request without a valid access token with 401 before the MCP server reads it, and
    otherwise leaves the job seeker on the request for the tools."""

    def __init__(self, server: MCPServer[Any]) -> None:
        self._mcp = StreamableHTTPASGIApp(server.session_manager)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        request = Request(scope)
        try:
            job_seeker = await anyio.to_thread.run_sync(mcp_job_seeker_id, request)
        except HTTPException as exc:
            headers = dict(exc.headers or {})
            if exc.status_code == status.HTTP_401_UNAUTHORIZED:
                headers["WWW-Authenticate"] = "Bearer"
            await JSONResponse({"detail": exc.detail}, exc.status_code, headers)(scope, receive, send)
            return
        request.state.job_seeker = job_seeker
        await self._mcp(scope, receive, send)
