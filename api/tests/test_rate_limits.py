"""Rate limits (BIG-88, app/rate_limits.py): each limit refuses the request after it with 429 and
Retry-After, counted in Postgres. The limits are lowered here so a test needs only a few requests."""

import time
from dataclasses import replace
from types import SimpleNamespace
from typing import Any

import psycopg
import pytest
from psycopg import sql

from app import rate_limits
from app.rate_limits import (
    VIEWER_IP_HEADER,
    VIEWER_IP_SIGNATURE_HEADER,
    caller_hash,
    client_ip,
    viewer_ip_signature,
)
from tests.conftest import TEST_SCHEMA

UNKNOWN_LINK = "/share-links/AAAAAAAAAA"
APPLICATION = {"company": "Northwind", "title": "Engineer"}


def query(settings, statement, params=()):
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        cursor = conn.execute(statement, params)
        return cursor.fetchall() if cursor.description else []


@pytest.fixture
def limit(monkeypatch):
    """Lowers one limit to `per_minute` for this test. Waits out the last seconds of a minute first,
    so the requests a test makes all fall in the same one."""
    seconds = time.time() % 60
    if seconds > 57:
        time.sleep(60.5 - seconds)

    def lower(name: str, per_minute: int) -> None:
        monkeypatch.setattr(rate_limits, name, replace(getattr(rate_limits, name), per_minute=per_minute))

    return lower


def access_token(client, token) -> dict[str, str]:
    res = client.post("/me/access-tokens", json={"name": "Script"}, headers=token())
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


def assert_too_many(res) -> None:
    assert res.status_code == 429, res.text
    seconds = int(res.headers["Retry-After"])
    assert 1 <= seconds <= 60
    assert res.json() == {"detail": f"Too many requests. Try again in {seconds} seconds."}


def test_a_job_seekers_reads_are_limited_apart_from_their_writes(client, token, limit):
    limit("JOB_SEEKER_READS", 2)
    for _ in range(2):
        assert client.get("/applications", headers=token()).status_code == 200
    assert_too_many(client.get("/applications", headers=token()))
    assert_too_many(client.get("/me/access-tokens", headers=token()))
    assert client.post("/applications", json=APPLICATION, headers=token()).status_code == 201
    # Another job seeker has their own count.
    assert client.get("/applications", headers=token("bob")).status_code == 200


def test_a_job_seekers_writes_are_limited_apart_from_their_reads(client, token, limit):
    limit("JOB_SEEKER_WRITES", 2)
    for _ in range(2):
        assert client.post("/applications", json=APPLICATION, headers=token()).status_code == 201
    assert_too_many(client.post("/applications", json=APPLICATION, headers=token()))
    assert_too_many(client.post("/me/onboard", headers=token()))
    assert client.get("/applications", headers=token()).status_code == 200


def test_an_access_tokens_reads_are_limited_apart_from_its_job_seekers_web_token(client, token, limit):
    script = access_token(client, token)
    limit("ACCESS_TOKEN_READS", 2)
    for _ in range(2):
        assert client.get("/applications", headers=script).status_code == 200
    assert_too_many(client.get("/applications", headers=script))
    assert client.post("/applications", json=APPLICATION, headers=script).status_code == 201
    assert client.get("/applications", headers=token()).status_code == 200
    # Another token of the same job seeker has its own count.
    assert client.get("/applications", headers=access_token(client, token)).status_code == 200


def test_an_access_tokens_writes_are_limited(client, token, limit):
    script = access_token(client, token)
    limit("ACCESS_TOKEN_WRITES", 2)
    for _ in range(2):
        assert client.post("/applications", json=APPLICATION, headers=script).status_code == 201
    assert_too_many(client.post("/applications", json=APPLICATION, headers=script))
    assert client.get("/applications", headers=script).status_code == 200
    assert client.post("/applications", json=APPLICATION, headers=token()).status_code == 201


def test_an_access_tokens_requests_count_against_its_job_seeker_too(client, token, limit):
    scripts = [access_token(client, token), access_token(client, token)]
    limit("JOB_SEEKER_READS", 3)
    assert client.get("/applications", headers=token()).status_code == 200
    assert client.get("/applications", headers=scripts[0]).status_code == 200
    assert client.get("/applications", headers=scripts[1]).status_code == 200
    assert_too_many(client.get("/applications", headers=scripts[1]))


def test_a_share_links_routes_are_limited_per_ip_address(client, limit):
    limit("IP_REQUESTS", 2)
    assert client.get(UNKNOWN_LINK).status_code == 404
    assert client.post(f"{UNKNOWN_LINK}/viewer-token", json={"passcode": "x"}).status_code == 404
    assert_too_many(client.get(UNKNOWN_LINK))
    assert_too_many(client.get(f"{UNKNOWN_LINK}/journey"))
    assert client.get("/health").status_code == 200


def test_the_viewer_ip_next_js_signs_has_its_own_count(settings, client, limit):
    limit("IP_REQUESTS", 1)

    def viewer(ip: str, signature: str | None = None) -> dict[str, str]:
        signature = viewer_ip_signature(settings.api_secret, ip) if signature is None else signature
        return {VIEWER_IP_HEADER: ip, VIEWER_IP_SIGNATURE_HEADER: signature}

    assert client.get(UNKNOWN_LINK, headers=viewer("203.0.113.7")).status_code == 404
    assert_too_many(client.get(UNKNOWN_LINK, headers=viewer("203.0.113.7")))
    assert client.get(UNKNOWN_LINK, headers=viewer("203.0.113.8")).status_code == 404
    # Unsigned, or signed for another address: the caller's own address, used once already here.
    assert client.get(UNKNOWN_LINK).status_code == 404
    assert_too_many(client.get(UNKNOWN_LINK, headers=viewer("203.0.113.9", signature="")))
    assert_too_many(client.get(UNKNOWN_LINK, headers=viewer("203.0.113.9", viewer_ip_signature("x", "203.0.113.9"))))


def test_the_count_starts_again_each_minute(settings, client, token, limit):
    limit("JOB_SEEKER_READS", 1)
    assert client.get("/applications", headers=token()).status_code == 200
    assert_too_many(client.get("/applications", headers=token()))
    query(settings, "update rate_limit_counts set window_start = window_start - interval '1 minute'")
    assert client.get("/applications", headers=token()).status_code == 200
    assert [row[0] for row in query(settings, "select count from rate_limit_counts")] == [1]


def test_counts_name_callers_by_a_keyed_hash_and_idle_ones_are_deleted(settings, client, token):
    query(
        settings,
        "insert into rate_limit_counts (key, window_start, count) values ('idle', now() - interval '11 minutes', 1)",
    )
    assert client.get("/applications", headers=token()).status_code == 200
    assert query(settings, "select key, count from rate_limit_counts") == [
        (f"job_seeker_reads:{caller_hash(settings.api_secret, 'alice')}", 1)
    ]


# Which IP address a request counts against, without a database.


def stand_in(headers: dict[str, str], on_vercel: bool = False, host: str | None = "10.0.0.1") -> Any:
    settings = SimpleNamespace(api_secret="secret", on_vercel=on_vercel)
    return SimpleNamespace(
        app=SimpleNamespace(state=SimpleNamespace(settings=settings)),
        headers=headers,
        client=SimpleNamespace(host=host) if host else None,
    )


def test_the_ip_address_is_the_callers_own_unless_next_js_signs_the_viewers():
    assert client_ip(stand_in({})) == "10.0.0.1"
    assert client_ip(stand_in({}, host=None)) == "unknown"
    signed = {VIEWER_IP_HEADER: "203.0.113.7", VIEWER_IP_SIGNATURE_HEADER: viewer_ip_signature("secret", "203.0.113.7")}
    assert client_ip(stand_in(signed)) == "203.0.113.7"
    assert client_ip(stand_in({**signed, VIEWER_IP_SIGNATURE_HEADER: "0" * 64})) == "10.0.0.1"


def test_the_signature_is_the_one_next_js_makes():
    # The same vector as src/lib/api.test.ts, so the two sides stay in step.
    assert viewer_ip_signature("test-secret-test-secret-test-secret", "203.0.113.7") == (
        "c2a7931d844b98cc7f347880fa3cc27fa22440b716df16c66f7223ecedb92a06"
    )


def test_x_forwarded_for_is_trusted_only_on_vercel():
    forwarded = {"x-forwarded-for": "198.51.100.4, 10.1.1.1"}
    assert client_ip(stand_in(forwarded)) == "10.0.0.1"
    assert client_ip(stand_in(forwarded, on_vercel=True)) == "198.51.100.4"
    assert client_ip(stand_in({}, on_vercel=True)) == "10.0.0.1"


def test_reads_are_get_head_and_options():
    assert [rate_limits.is_read(m) for m in ("GET", "head", "OPTIONS", "POST", "PATCH", "DELETE")] == [
        True,
        True,
        True,
        False,
        False,
        False,
    ]
