"""Bigfoot API: create, read, update, and delete a job seeker's applications and their interviews,
and the access tokens that let their scripts do the same."""

import os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg import sql
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app import mcp_server, monitoring, rate_limits
from app.routes import (
    access_tokens,
    account,
    applications,
    health,
    interviews,
    journey,
    postings,
    share_links,
)
from app.settings import Settings, get_settings

DESCRIPTION = """\
Bigfoot's data API: a job seeker's applications and their interviews, in Supabase Postgres.

Every route but `/health` and a share link's status and passcode check needs
`Authorization: Bearer <token>`, and reads and writes only the data of the job seeker the token
names. There are two kinds of token that name a job seeker:

- **Access token** (`AccessToken`): a secret starting with `bigfoot_` that a job seeker creates on
  their Account page and gives a script, such as a cron job. It works on the applications and
  interviews routes, expires after a year, and can be revoked
  ([ADR 0003](https://github.com/wisamjs/bigfoot/blob/main/docs/adr/0003-access-tokens-open-fastapi-to-scripts.md)).
- **Web token** (`WebToken`): a short-lived JWT the Next.js server signs for the signed-in job
  seeker. The browser itself never calls this API. Web tokens work on every route, and are the only
  way to use the Account, access tokens, and share links routes
  ([ADR 0001](https://github.com/wisamjs/bigfoot/blob/main/docs/adr/0001-fastapi-behind-nextjs-with-authjs.md)).

A third kind, the **viewer token** (`ViewerToken`), names a share link instead: a viewer gets one by
typing the link's passcode, and it reads only that link's journey
([ADR 0008](https://github.com/wisamjs/bigfoot/blob/main/docs/adr/0008-a-share-link-lets-a-viewer-read-a-journey.md)).

Terms such as posting, application, interview, Waiting, sample application, and access token are defined in
[GLOSSARY.md](https://github.com/wisamjs/bigfoot/blob/main/GLOSSARY.md).

`/mcp`, not listed here, is an MCP server over Streamable HTTP whose tools only read: a job seeker's own Claude calls
it with one of their access tokens, and each call counts as a read against the rate limits below.

To try a request, click **Authorize** and paste an access token from the Account page, or a web
token from `node scripts/dev-api-token.mjs`.

"""

TAGS = [
    {
        "name": "Account",
        "description": "The signed-in job seeker: onboarding, exporting, and deleting the account. Web tokens only.",
    },
    {
        "name": "Access tokens",
        "description": "Secrets that let a job seeker's scripts use the API as them. Web tokens only.",
    },
    {
        "name": "Share links",
        "description": "Private links that let a viewer follow the job seeker's search, each with its own passcode."
        " Web tokens only.",
    },
    {
        "name": "Journey",
        "description": "A viewer's side of a share link: its status and passcode check need no token; the journey"
        " needs the viewer token the passcode check returns.",
    },
    {
        "name": "Postings",
        "description": "Roles companies advertise that the job seeker has saved to apply to. Mark applied turns one "
        "into an application.",
    },
    {"name": "Applications", "description": "Roles the job seeker has applied to, each with its interviews."},
    {"name": "Interviews", "description": "Conversations in a company's hiring process, one application each."},
    {"name": "Health", "description": "Whether the API is up. Needs no token."},
]


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    # Before the app exists, so Sentry's FastAPI integration instruments it.
    monitoring.init(settings.sentry_dsn, os.environ)

    def configure(conn: Any) -> None:
        # Supabase's session pooler rejects server-side prepared statements across clients.
        conn.prepare_threshold = None
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(settings.db_schema)))
        # Timestamps go out in UTC whatever the server's default zone; browsers localize them.
        conn.execute("set timezone to 'UTC'")
        conn.commit()

    mcp = mcp_server.create_server()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        pool = ConnectionPool(
            settings.database_url,
            min_size=1,
            max_size=5,
            kwargs={"row_factory": dict_row},
            configure=configure,
            open=True,
        )
        app.state.pool = pool
        try:
            async with mcp.session_manager.run():
                yield
        finally:
            pool.close()

    docs = settings.api_docs
    app = FastAPI(
        title="Bigfoot API",
        description=DESCRIPTION + rate_limits.description(),
        version="0.1.0",
        openapi_tags=TAGS,
        lifespan=lifespan,
        # Developers only (Settings.api_docs); app.openapi() still builds the schema when off.
        docs_url="/docs" if docs else None,
        redoc_url="/redoc" if docs else None,
        openapi_url="/openapi.json" if docs else None,
    )
    app.state.settings = settings
    app.add_exception_handler(RequestValidationError, validation_error)
    for module in (health, account, access_tokens, share_links, journey, postings, applications, interviews):
        app.include_router(module.router)
    app.include_router(journey.preview_router)
    app.add_route(mcp_server.PATH, mcp_server.Authenticated(mcp), include_in_schema=False)
    return app


# What a validation error says about each field. Never `input` or `ctx`, which repeat what was sent:
# a 422 must not echo a request's text back.
VALIDATION_ERROR_KEYS = ("type", "loc", "msg")


async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """FastAPI's 422, with only where and why each field failed."""
    detail = [{key: error[key] for key in VALIDATION_ERROR_KEYS if key in error} for error in exc.errors()]
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, content={"detail": detail})
