import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# Share the Next.js app's .env.local (repo root); real environment variables win.
load_dotenv(Path(__file__).resolve().parents[2] / ".env.local", override=False)


@dataclass(frozen=True)
class Settings:
    database_url: str
    api_secret: str
    db_schema: str
    # Serve /docs, /redoc and /openapi.json. Off unless API_DOCS=true: they are for developers.
    api_docs: bool = False
    # Where error reports go (BIG-14). Unset in tests and most local runs: nothing is sent.
    sentry_dsn: str | None = None
    # Running on Vercel, which sets `x-forwarded-for` to the caller's IP address itself, so the rate
    # limits can trust it (app/rate_limits.py). Elsewhere a caller could write it.
    on_vercel: bool = False


# Variables the API can't run without. Must match .env.example (tests/test_settings.py); the
# Next.js app keeps its own list in src/lib/env.ts.
REQUIRED_ENV = ("DATABASE_URL", "API_SECRET")

# Variables the API checks but doesn't need. SENTRY_DSN is required in production only.
OPTIONAL_ENV = ("SENTRY_DSN",)


def env_problems(env: Mapping[str, str]) -> list[str]:
    """Everything wrong with the environment; empty when it is fine."""
    problems = []
    missing = [name for name in REQUIRED_ENV if not env.get(name, "").strip()]
    if missing:
        problems.append(f"Missing: {', '.join(missing)} (see .env.example)")
    # Vercel's Production environment. Previews and local runs may serve the docs.
    if env.get("VERCEL_ENV") == "production" and _api_docs(env):
        problems.append("API_DOCS must not be true in production")
    if env.get("VERCEL_ENV") == "production" and not env.get("SENTRY_DSN", "").strip():
        problems.append("Missing in production: SENTRY_DSN (see .env.example)")
    schema = env.get("DB_SCHEMA", "public")
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", schema):
        problems.append(f"Invalid DB_SCHEMA: {schema!r}")
    return problems


def _api_docs(env: Mapping[str, str]) -> bool:
    return env.get("API_DOCS", "").strip().lower() == "true"


def get_settings(env: Mapping[str, str] | None = None) -> Settings:
    """The API's settings, read at startup. Raises one error naming every problem."""
    env = os.environ if env is None else env
    problems = env_problems(env)
    if problems:
        raise RuntimeError("Invalid environment variables:\n" + "\n".join(f"- {problem}" for problem in problems))
    return Settings(
        database_url=env["DATABASE_URL"],
        api_secret=env["API_SECRET"],
        db_schema=env.get("DB_SCHEMA", "public"),
        api_docs=_api_docs(env),
        sentry_dsn=env.get("SENTRY_DSN", "").strip() or None,
        on_vercel=env.get("VERCEL") == "1",
    )
