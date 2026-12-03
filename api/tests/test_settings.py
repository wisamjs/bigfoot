"""The API refuses to start with a gap in its environment, and names every problem at once."""

import re
from pathlib import Path

import pytest

from app.settings import PRODUCTION_DATABASE_REF, REQUIRED_ENV, env_problems, get_settings

COMPLETE = {"DATABASE_URL": "postgresql://db.example/postgres", "API_SECRET": "secret"}
ENV_EXAMPLE = Path(__file__).resolve().parents[2] / ".env.example"


def without(*names: str) -> dict[str, str]:
    return {name: value for name, value in COMPLETE.items() if name not in names}


def test_a_complete_environment_has_no_problems():
    assert env_problems(COMPLETE) == []
    settings = get_settings(COMPLETE)
    assert (settings.database_url, settings.api_secret) == (COMPLETE["DATABASE_URL"], COMPLETE["API_SECRET"])
    assert (settings.db_schema, settings.api_docs) == ("public", False)


def test_one_missing_variable_is_named():
    assert env_problems(without("API_SECRET")) == ["Missing: API_SECRET (see .env.example)"]


def test_a_blank_variable_counts_as_missing():
    assert env_problems({**COMPLETE, "DATABASE_URL": " "}) == ["Missing: DATABASE_URL (see .env.example)"]


def test_several_missing_variables_are_named_in_one_message():
    with pytest.raises(RuntimeError) as error:
        get_settings({})
    assert "Missing: DATABASE_URL, API_SECRET (see .env.example)" in str(error.value)


def test_api_docs_must_be_off_in_production():
    docs_on = {**COMPLETE, "API_DOCS": "true"}
    production = {**docs_on, "VERCEL_ENV": "production", "SENTRY_DSN": "https://key@sentry.example/1"}
    assert env_problems(production) == ["API_DOCS must not be true in production"]
    assert env_problems({**docs_on, "VERCEL_ENV": "preview"}) == []
    assert env_problems(docs_on) == []
    assert get_settings(docs_on).api_docs is True


def test_sentry_dsn_is_required_in_production_only():
    assert env_problems({**COMPLETE, "VERCEL_ENV": "production"}) == [
        "Missing in production: SENTRY_DSN (see .env.example)"
    ]
    assert env_problems({**COMPLETE, "VERCEL_ENV": "preview"}) == []
    assert get_settings(COMPLETE).sentry_dsn is None
    assert get_settings({**COMPLETE, "SENTRY_DSN": " https://key@sentry.example/1 "}).sentry_dsn == (
        "https://key@sentry.example/1"
    )


def test_a_preview_never_runs_on_the_production_database():
    production_url = {
        **COMPLETE,
        "DATABASE_URL": f"postgresql://postgres.{PRODUCTION_DATABASE_REF}@pooler.example/postgres",
    }
    assert env_problems({**production_url, "VERCEL_ENV": "preview"}) == [
        "DATABASE_URL must not be the Production database in a Preview"
    ]
    assert (
        env_problems({**production_url, "VERCEL_ENV": "production", "SENTRY_DSN": "https://k@sentry.example/1"}) == []
    )


def test_every_problem_is_reported_together():
    with pytest.raises(RuntimeError) as error:
        get_settings({"API_DOCS": "TRUE", "VERCEL_ENV": "production", "DB_SCHEMA": "Not Valid"})
    message = str(error.value)
    assert "Missing: DATABASE_URL, API_SECRET" in message
    assert "API_DOCS must not be true in production" in message
    assert "Invalid DB_SCHEMA: 'Not Valid'" in message


def test_every_required_variable_is_in_env_example():
    documented = set(re.findall(r"^([A-Z][A-Z0-9_]*)=", ENV_EXAMPLE.read_text(), re.MULTILINE))
    assert set(REQUIRED_ENV) <= documented
