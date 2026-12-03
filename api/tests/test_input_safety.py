"""What a job seeker or a script sends can't carry a script into anything that shows it. Text is stored as written and
escaped where shown (src/test/xss.ts); the Markdown notes keep no HTML but `<u>`, control characters are stripped, a
posting link is http(s) only, and an error never sends the input or a stack trace back."""

import re
import time
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from pydantic import BaseModel

from app.main import create_app
from app.models import (
    AccessTokenCreate,
    ApplicationCreate,
    InterviewCreate,
    InterviewPatch,
    ParticipantInput,
    PostingCreate,
    ShareLinkCreate,
)
from app.settings import Settings
from tests.conftest import TEST_SCHEMA

APPLICATION = {"company": "Northwind", "title": "Engineer"}
INTERVIEW = {"category": "technical", "title": "Technical", "at": None, "participants": [{"role": "Recruiter"}]}

# OWASP's XSS filter evasion cheat sheet, in brief: tags, handlers, URLs, entities and broken tags.
XSS_PAYLOADS = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "<svg/onload=alert(1)>",
    '"><script>alert(document.cookie)</script>',
    "<a href=\"javascript:alert('x')\">click</a>",
    "<iframe src=javascript:alert(1)></iframe>",
    "<body onload=alert(1)>",
    "<scr<script>ipt>alert(1)</scr</script>ipt>",
    "<!--<script>alert(1)</script>-->",
    "<u onmouseover=alert(1)>hover</u>",
    "&lt;script&gt;alert(1)&lt;/script&gt;",
    "javascript:alert(1)",
    "{{constructor.constructor('alert(1)')()}}",
    "'; DROP TABLE applications; --",
]
TAG = re.compile(r"<[A-Za-z/!?][^>]*>")
UNDERLINE = re.compile(r"</?u>", re.IGNORECASE)


def query(settings, statement, params=()):
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        cursor = conn.execute(statement, params)
        return cursor.fetchall() if cursor.description else []


# XSS


@pytest.mark.parametrize("payload", XSS_PAYLOADS)
def test_plain_text_is_stored_as_written(client, token, payload):
    """Plain text is escaped where it's shown, so it keeps what the job seeker typed, tags and all."""
    created = client.post(
        "/applications",
        json={
            "company": payload,
            "title": payload,
            "salary": payload,
            "status": "closed",
            "outcome": "no_offer",
            "cause": "rejected",
        }
        | {"outcome_note": payload},
        headers=token(),
    ).json()
    interview = client.post(
        f"/applications/{created['id']}/interviews",
        json={**INTERVIEW, "at": "2026-11-20T17:00:00Z", "title": payload}
        | {"what_they_asked": payload, "takeaway": payload, "participants": [{"role": "Recruiter", "name": None}]},
        headers=token(),
    ).json()
    assert [created[f] for f in ("company", "title", "salary", "outcome_note")] == [payload] * 4
    assert [interview[f] for f in ("title", "what_they_asked", "takeaway")] == [payload] * 3


@pytest.mark.parametrize("payload", XSS_PAYLOADS)
@pytest.mark.parametrize("field", ["how_it_went", "prep_notes"])
def test_markdown_notes_keep_no_html_but_underline(field, payload):
    value = getattr(InterviewPatch.model_validate({field: f"**Before** {payload} <u>after</u>"}), field)
    assert value.startswith("**Before** ")
    assert value.endswith(" <u>after</u>")
    assert [tag for tag in TAG.findall(value) if not UNDERLINE.fullmatch(tag)] == []


@pytest.mark.parametrize(
    ("sent", "stored"),
    [
        ("<script>alert(1)</script>Prep", "alert(1)Prep"),
        ("<scr<b>ipt>alert(1)</script>", "ipt>alert(1)"),
        ("<<b>script>alert(1)", "alert(1)"),
        ("Ask about <u>on-call</u>", "Ask about <u>on-call</u>"),
        ("<U>Loud</U>", "<U>Loud</U>"),
        ("a < b && c > d", "a < b && c > d"),
        ("1 <2 and 3> 0", "1 <2 and 3> 0"),
        ("<svg/onload=alert(1)>Seen", "Seen"),
        ("Q&amp;A &lt;b&gt;", "Q&amp;A &lt;b&gt;"),
        ("\\<b> as text", "\\<b> as text"),
        ("<!-- hidden -->Seen", "Seen"),
        ("<!-- a > b -->Seen", "b -->Seen"),
        ("<b>", None),
    ],
)
def test_the_markdown_allowlist_removes_html_and_leaves_the_rest(sent, stored):
    assert InterviewPatch(prep_notes=sent).prep_notes == stored


@pytest.mark.parametrize(
    "notes",
    ["<!--" * 5_000, "<a" * 10_000, "<" * 20_000, "<a " + "x" * 19_997],
    ids=["unclosed comments", "unclosed tags", "angle brackets", "one long unclosed tag"],
)
def test_the_markdown_allowlist_stays_fast_on_the_longest_notes(notes):
    """The pattern is public, so text built to make it backtrack must not tie up the API."""
    started = time.perf_counter()
    InterviewPatch(prep_notes=notes)
    assert time.perf_counter() - started < 1


def test_the_markdown_allowlist_applies_through_the_api(client, token):
    application = client.post("/applications", json=APPLICATION, headers=token()).json()
    interview = client.post(
        f"/applications/{application['id']}/interviews",
        json=INTERVIEW | {"how_it_went": "<img src=x onerror=alert(1)>Fine", "prep_notes": "<u>Read</u><script>"},
        headers=token(),
    ).json()
    assert (interview["how_it_went"], interview["prep_notes"]) == ("Fine", "<u>Read</u>")


# Control characters


@pytest.mark.parametrize("field", ["company", "title", "salary"])
def test_one_line_text_loses_every_control_character(field):
    sent = "North\x00wind\n\u202e Robotics\t\x1b"
    assert getattr(ApplicationCreate.model_validate(APPLICATION | {field: sent}), field) == "Northwind Robotics"


def test_an_interview_title_loses_every_control_character():
    assert InterviewCreate.model_validate(INTERVIEW | {"title": "Technical\r\n\x07"}).title == "Technical"


@pytest.mark.parametrize("field", ["what_they_asked", "how_it_went", "takeaway", "prep_notes"])
def test_notes_keep_line_breaks_and_tabs_and_lose_other_control_characters(field):
    sent = "One\r\nTwo\x00\n\tThree\x1b[31m\u200f"
    assert getattr(InterviewPatch.model_validate({field: sent}), field) == "One\nTwo\n\tThree[31m\u200f"


def test_an_outcome_note_keeps_line_breaks_and_loses_other_control_characters():
    sent = APPLICATION | {
        "status": "closed",
        "outcome": "no_offer",
        "cause": "rejected",
        "outcome_note": "We\x08 went\r\nelsewhere",
    }
    assert ApplicationCreate.model_validate(sent).outcome_note == "We went\nelsewhere"


def test_text_of_only_control_characters_is_blank():
    assert InterviewPatch(takeaway="\x00\x01").takeaway is None
    with pytest.raises(ValueError):
        ApplicationCreate.model_validate(APPLICATION | {"company": "\x00\u202e"})


# URLs


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "JAVASCRIPT:alert(1)",
        " javascript:alert(1)",
        "java\x00script:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "vbscript:msgbox(1)",
        "file:///etc/passwd",
        "//evil.example",
    ],
)
def test_a_posting_link_must_be_http_or_https(url):
    with pytest.raises(ValueError, match="must be an http"):
        ApplicationCreate.model_validate(APPLICATION | {"posting_url": url})


def test_a_posting_link_keeps_http_and_https():
    for url in ("http://jobs.example.com/a", "HTTPS://jobs.example.com/a?b=c#d"):
        assert ApplicationCreate.model_validate(APPLICATION | {"posting_url": url}).posting_url == url


# Request models


def request_models() -> list[type[BaseModel]]:
    """Every model a route takes as its body, from the OpenAPI schema."""
    app = create_app(Settings(database_url="postgresql://unused", api_secret="unused", db_schema="public"))
    schema = app.openapi()
    names = {
        operation["requestBody"]["content"]["application/json"]["schema"]["$ref"].rsplit("/", 1)[1]
        for path in schema["paths"].values()
        for operation in path.values()
        if "requestBody" in operation
    }
    import app.models as models

    return [getattr(models, name) for name in sorted(names)]


@pytest.mark.parametrize("model", request_models(), ids=lambda model: model.__name__)
def test_every_request_body_refuses_unknown_fields(model):
    assert model.model_config.get("extra") == "forbid"
    assert model.model_json_schema().get("additionalProperties") is False


# Each table column the requests write, and the model and field that write it.
WRITTEN_BY = {
    ("applications", "company"): (ApplicationCreate, "company"),
    ("applications", "title"): (ApplicationCreate, "title"),
    ("applications", "salary"): (ApplicationCreate, "salary"),
    ("applications", "posting_url"): (ApplicationCreate, "posting_url"),
    ("applications", "outcome_note"): (ApplicationCreate, "outcome_note"),
    ("postings", "company"): (PostingCreate, "company"),
    ("postings", "title"): (PostingCreate, "title"),
    ("postings", "salary"): (PostingCreate, "salary"),
    ("postings", "posting_url"): (PostingCreate, "posting_url"),
    ("interviews", "title"): (InterviewCreate, "title"),
    ("interviews", "what_they_asked"): (InterviewCreate, "what_they_asked"),
    ("interviews", "how_it_went"): (InterviewCreate, "how_it_went"),
    ("interviews", "takeaway"): (InterviewCreate, "takeaway"),
    ("interviews", "prep_notes"): (InterviewCreate, "prep_notes"),
    ("participants", "role"): (ParticipantInput, "role"),
    ("participants", "name"): (ParticipantInput, "name"),
    ("access_tokens", "name"): (AccessTokenCreate, "name"),
    ("share_links", "label"): (ShareLinkCreate, "label"),
    ("share_links", "shared_by"): (ShareLinkCreate, "shared_by"),
}


def max_length(model: type[BaseModel], field: str) -> int:
    schema: dict[str, Any] = model.model_json_schema()["properties"][field]
    return next(option["maxLength"] for option in schema.get("anyOf", [schema]) if "maxLength" in option)


def test_every_length_a_request_allows_is_the_databases_check_constraint(settings, fresh_schema):
    constraints = {
        (table, column): int(limit)
        for table, definition in query(
            settings,
            "select conrelid::regclass::text, pg_get_constraintdef(oid) from pg_constraint"
            " where contype = 'c' and connamespace = %s::regnamespace",
            (TEST_SCHEMA,),
        )
        for column, limit in re.findall(r"char_length\((\w+)\) <= (\d+)", definition)
    }
    written = {key: key for key in WRITTEN_BY}
    assert {key for key in constraints if key[0] != "rate_limit_counts"} == set(written)
    for (table, column), (model, field) in WRITTEN_BY.items():
        assert max_length(model, field) == constraints[table, column], f"{table}.{column}"


# Errors


def test_a_validation_error_never_echoes_the_input(client, token):
    payload = "<script>alert(1)</script>" * 20
    res = client.post("/applications", json={"company": payload, "title": payload, "evil": payload}, headers=token())
    assert res.status_code == 422
    assert "<script>" not in res.text
    assert {key for error in res.json()["detail"] for key in error} == {"type", "loc", "msg"}


def test_a_malformed_body_never_echoes_it(client, token):
    res = client.post(
        "/applications",
        content=b'{"company": "<script>alert(1)</script>',
        headers=token() | {"content-type": "application/json"},
    )
    assert res.status_code == 422
    assert "<script>" not in res.text


def test_a_server_error_has_no_stack_trace():
    app = create_app(Settings(database_url="postgresql://unused", api_secret="unused", db_schema="public"))

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("secret detail <script>")

    res = TestClient(app, raise_server_exceptions=False).get("/boom")
    assert (res.status_code, res.text) == (500, "Internal Server Error")
