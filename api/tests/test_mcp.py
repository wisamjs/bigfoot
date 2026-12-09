"""The MCP server at /mcp (app/mcp_server.py): tools that only read, for a job seeker's own Claude, with an access
token."""

import time
from dataclasses import replace
from datetime import UTC, datetime, timedelta

import jwt
import psycopg
import pytest
from psycopg import sql

from app import rate_limits
from app.auth import MCP_ACCESS_TOKENS_ONLY, MCP_INVALID_TOKEN, MCP_NO_TOKEN, VIEWER_AUDIENCE, VIEWER_ISSUER
from tests.conftest import TEST_SCHEMA

PAST = (datetime.now(UTC) - timedelta(days=3)).replace(microsecond=0)
FUTURE = (datetime.now(UTC) + timedelta(days=2)).replace(microsecond=0)
LATER = FUTURE + timedelta(days=5)
MCP_HEADERS = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"}


def query(settings, statement, params=()):
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        cursor = conn.execute(statement, params)
        return cursor.fetchall() if cursor.description else []


def access_token(client, token, job_seeker="alice") -> dict[str, str]:
    res = client.post("/me/access-tokens", json={"name": "Claude"}, headers=token(job_seeker))
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['token']}", "id": res.json()["id"]}


def bearer(headers):
    return {"Authorization": headers["Authorization"]}


def rpc(client, headers, method, params=None):
    return client.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}},
        headers={**MCP_HEADERS, **headers},
    )


def call(client, headers, tool, **arguments):
    """A tool's structured result; fails on a tool error."""
    res = rpc(client, headers, "tools/call", {"name": tool, "arguments": arguments})
    assert res.status_code == 200, res.text
    result = res.json()["result"]
    assert not result.get("isError"), result
    structured = result["structuredContent"]
    return structured.get("result", structured) if set(structured) == {"result"} else structured


def create_application(client, headers, company="Ramp", **fields):
    res = client.post("/applications", json={"company": company, "title": "Staff Engineer", **fields}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def add(client, headers, application, category="technical", at=PAST, cancelled=False, **fields):
    body = {
        "category": category,
        "title": category.replace("_", " ").title(),
        "at": None if at is None else at.isoformat(),
        "cancelled": cancelled,
        "participants": [{"role": "Recruiter", "name": "Dana Lee"}],
        **fields,
    }
    res = client.post(f"/applications/{application['id']}/interviews", json=body, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# The server and its tools


def test_mcp_lists_the_four_tools_and_each_only_reads(client, token):
    res = rpc(client, bearer(access_token(client, token)), "tools/list")
    assert res.status_code == 200, res.text
    assert res.headers["content-type"].startswith("application/json")
    tools = res.json()["result"]["tools"]
    assert [tool["name"] for tool in tools] == ["upcoming_interviews", "list_applications", "get_application", "counts"]
    for tool in tools:
        assert tool["annotations"]["readOnlyHint"] is True
        assert tool["annotations"]["destructiveHint"] is False
        assert "job seeker" in tool["description"]
    assert set(tools[1]["inputSchema"]["properties"]) == {"status", "company"}
    assert tools[2]["inputSchema"]["required"] == ["application_id"]


def test_initialize_names_the_server_and_explains_its_terms(client, token):
    params = {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "test", "version": "1"}}
    res = rpc(client, bearer(access_token(client, token)), "initialize", params)
    assert res.status_code == 200, res.text
    result = res.json()["result"]
    assert result["serverInfo"]["name"] == "Bigfoot"
    assert "interview category" in result["instructions"]


def test_upcoming_interviews_are_the_scheduled_ones_ahead_soonest_first(client, token):
    headers = token()
    ramp = create_application(client, headers)
    add(client, headers, ramp, "recruiter", PAST)
    later = add(client, headers, ramp, "system_design", LATER)
    soon = add(client, headers, ramp, "technical", FUTURE)
    add(client, headers, ramp, "culture", None)
    add(client, headers, ramp, "collaboration", FUTURE, cancelled=True)

    upcoming = call(client, bearer(access_token(client, token)), "upcoming_interviews")

    assert [i["interview_id"] for i in upcoming] == [soon["id"], later["id"]]
    first = upcoming[0]
    assert first["application_id"] == ramp["id"]
    assert (first["company"], first["role"], first["category"], first["title"]) == (
        "Ramp",
        "Staff Engineer",
        "technical",
        "Technical",
    )
    assert datetime.fromisoformat(first["at"]) == FUTURE
    # Round numbers count every interview by date: the past one, then Cancelled at FUTURE, the two ahead, and
    # Unscheduled last.
    assert [i["round_number"] for i in upcoming] == [2, 4]
    assert first["participants"] == [{"id": first["participants"][0]["id"], "role": "Recruiter", "name": "Dana Lee"}]


def test_list_applications_filters_by_status_and_company(client, token):
    headers = token()
    ramp = create_application(client, headers, "Ramp")
    add(client, headers, ramp, "technical", PAST)
    add(client, headers, ramp, "technical", FUTURE)
    closed = create_application(client, headers, "Northwind Robotics", status="closed", outcome="no_offer")
    script = bearer(access_token(client, token))

    everything = call(client, script, "list_applications")
    assert [a["id"] for a in everything] == [ramp["id"], closed["id"]]
    assert everything[0]["completed_interviews"] == 1
    assert datetime.fromisoformat(everything[0]["next_interview_at"]) == FUTURE
    assert "interviews" not in everything[0]

    assert [a["id"] for a in call(client, script, "list_applications", status="closed")] == [closed["id"]]
    assert [a["id"] for a in call(client, script, "list_applications", company="northwind")] == [closed["id"]]
    assert call(client, script, "list_applications", status="active", company="northwind") == []


def test_get_application_has_its_interviews_with_notes_and_round_numbers(client, token):
    headers = token()
    ramp = create_application(client, headers)
    second = add(client, headers, ramp, "technical", PAST, what_they_asked="Cache a feed", prep_notes="Read up")
    first = add(client, headers, ramp, "recruiter", PAST - timedelta(days=2), takeaway="Draw it first")

    detail = call(client, bearer(access_token(client, token)), "get_application", application_id=ramp["id"])

    assert detail["company"] == "Ramp"
    assert [(i["id"], i["round_number"]) for i in detail["interviews"]] == [(first["id"], 1), (second["id"], 2)]
    assert detail["interviews"][0]["takeaway"] == "Draw it first"
    assert detail["interviews"][1]["what_they_asked"] == "Cache a feed"
    assert detail["interviews"][1]["prep_notes"] == "Read up"
    assert detail["interviews"][1]["participants"][0]["role"] == "Recruiter"


def test_counts_applications_by_status_and_outcome_and_interviews_by_category(client, token):
    headers = token()
    ramp = create_application(client, headers)
    add(client, headers, ramp, "technical", PAST)
    add(client, headers, ramp, "technical", PAST)
    add(client, headers, ramp, "technical", FUTURE)
    add(client, headers, ramp, "technical", None)
    add(client, headers, ramp, "culture", FUTURE, cancelled=True)
    create_application(client, headers, "Northwind", status="closed", outcome="offer")
    create_application(client, headers, "Maple Labs", status="closed", outcome="no_offer")

    counts = call(client, bearer(access_token(client, token)), "counts")

    assert counts["applications_by_status"] == {"active": 1, "closed": 2}
    assert counts["applications_by_outcome"] == {"offer": 1, "no_offer": 1}
    by_category = counts["interviews_by_category"]
    assert by_category["technical"] == {"completed": 2, "scheduled": 1, "unscheduled": 1, "cancelled": 0}
    assert by_category["culture"] == {"completed": 0, "scheduled": 0, "unscheduled": 0, "cancelled": 1}
    assert by_category["recruiter"] == {"completed": 0, "scheduled": 0, "unscheduled": 0, "cancelled": 0}


# Scoping


def test_each_tool_returns_only_the_tokens_job_seekers_data(client, token):
    mine = create_application(client, token("alice"), "Ramp")
    add(client, token("alice"), mine, "technical", FUTURE)
    theirs = create_application(client, token("bob"), "Northwind")
    add(client, token("bob"), theirs, "technical", FUTURE)
    alice = bearer(access_token(client, token, "alice"))

    assert [i["application_id"] for i in call(client, alice, "upcoming_interviews")] == [mine["id"]]
    assert [a["id"] for a in call(client, alice, "list_applications")] == [mine["id"]]
    assert call(client, alice, "counts")["applications_by_status"] == {"active": 1, "closed": 0}
    assert call(client, alice, "get_application", application_id=mine["id"])["id"] == mine["id"]

    res = rpc(client, alice, "tools/call", {"name": "get_application", "arguments": {"application_id": theirs["id"]}})
    assert res.status_code == 200, res.text
    result = res.json()["result"]
    assert result["isError"] is True
    assert "Application not found" in result["content"][0]["text"]


# Refused tokens


def assert_refused(res, detail):
    assert res.status_code == 401, res.text
    assert res.json() == {"detail": detail}
    assert res.headers["WWW-Authenticate"] == "Bearer"


def test_no_token_is_refused_and_no_tool_runs(client, monkeypatch):
    ran = []
    monkeypatch.setattr("app.mcp_server.job_seeker_applications", lambda *_: ran.append(1) or [])
    assert_refused(rpc(client, {}, "tools/call", {"name": "counts", "arguments": {}}), MCP_NO_TOKEN)
    assert_refused(rpc(client, {"Authorization": "Basic abc"}, "tools/list"), MCP_NO_TOKEN)
    assert ran == []


def test_a_revoked_expired_or_unknown_access_token_is_refused(settings, client, token):
    revoked = access_token(client, token)
    assert client.delete(f"/me/access-tokens/{revoked['id']}", headers=token()).status_code == 204
    assert_refused(rpc(client, bearer(revoked), "tools/list"), MCP_INVALID_TOKEN)

    expired = access_token(client, token)
    query(settings, "update access_tokens set expires_at = now() - interval '1 second' where id = %s", (expired["id"],))
    assert_refused(rpc(client, bearer(expired), "tools/list"), MCP_INVALID_TOKEN)

    assert_refused(rpc(client, {"Authorization": "Bearer bigfoot_" + "x" * 43}, "tools/list"), MCP_INVALID_TOKEN)
    assert_refused(rpc(client, {"Authorization": "Bearer bigfoot_short"}, "tools/list"), MCP_INVALID_TOKEN)


def test_a_web_token_or_a_viewer_token_is_refused(settings, client, token):
    assert_refused(rpc(client, token(), "tools/list"), MCP_ACCESS_TOKENS_ONLY)
    viewer = jwt.encode(
        {"sub": "abcdefghij", "ver": 1, "aud": VIEWER_AUDIENCE, "iss": VIEWER_ISSUER, "exp": int(time.time()) + 60},
        settings.api_secret,
        algorithm="HS256",
    )
    assert_refused(rpc(client, {"Authorization": f"Bearer {viewer}"}, "tools/list"), MCP_ACCESS_TOKENS_ONLY)


def test_mcp_is_not_in_the_openapi_schema(client):
    assert "/mcp" not in client.app.openapi()["paths"]


# Rate limits


@pytest.fixture
def limit(monkeypatch):
    """Lowers one limit for this test, after waiting out the last seconds of a minute."""
    seconds = time.time() % 60
    if seconds > 57:
        time.sleep(60.5 - seconds)

    def lower(name: str, per_minute: int) -> None:
        monkeypatch.setattr(rate_limits, name, replace(getattr(rate_limits, name), per_minute=per_minute))

    return lower


def test_a_tool_call_counts_as_a_read_against_the_access_token(client, token, limit):
    script = bearer(access_token(client, token))
    limit("ACCESS_TOKEN_WRITES", 0)
    limit("ACCESS_TOKEN_READS", 2)
    for _ in range(2):
        call(client, script, "counts")
    res = rpc(client, script, "tools/call", {"name": "counts", "arguments": {}})
    assert res.status_code == 429, res.text
    assert 1 <= int(res.headers["Retry-After"]) <= 60
    assert "WWW-Authenticate" not in res.headers


def test_a_tool_call_counts_as_a_read_against_the_job_seeker(client, token, limit):
    script = bearer(access_token(client, token))
    limit("JOB_SEEKER_WRITES", 0)
    limit("JOB_SEEKER_READS", 2)
    call(client, script, "counts")
    assert client.get("/applications", headers=token()).status_code == 200
    assert rpc(client, script, "tools/call", {"name": "counts", "arguments": {}}).status_code == 429
