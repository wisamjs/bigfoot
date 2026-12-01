"""POST /me/onboard: records the job seeker, and gives them nothing else.

Bigfoot no longer gives new job seekers sample applications; those who received them keep them as
they were (GLOSSARY.md, Sample application).
"""

from concurrent.futures import ThreadPoolExecutor

import psycopg
from psycopg import sql

from tests.conftest import TEST_SCHEMA


def onboard(client, headers):
    res = client.post("/me/onboard", headers=headers)
    assert res.status_code == 204, res.text


def execute(settings, statement, params=()):
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        cursor = conn.execute(statement, params)
        return cursor.fetchall() if cursor.description else None


TABLES = ("applications", "interviews", "participants", "interview_participants", "postings")


def test_requires_a_token(client):
    assert client.post("/me/onboard").status_code == 401


def test_first_time_records_the_job_seeker_and_nothing_else(settings, client, token):
    onboard(client, token())

    assert execute(settings, "select job_seeker_id, samples_seeded_at from job_seekers") == [("alice", None)]
    for table in TABLES:
        assert execute(settings, sql.SQL("select 1 from {}").format(sql.Identifier(table))) == [], table


def test_existing_samples_stay_exactly_as_they_were(settings, client, token):
    """A job seeker who received samples before onboarding stopped giving them keeps them, edits and all."""
    execute(
        settings,
        "insert into job_seekers (job_seeker_id, samples_seeded_at, last_seen_at)"
        " values ('alice', '2026-11-20T12:00:00Z', '2026-11-20T12:00:00Z')",
    )
    execute(
        settings,
        "insert into applications (job_seeker_id, company, title, is_sample, updated_at)"
        " values ('alice', 'Mine now', 'Frontend Engineer', true, '2026-11-21T12:00:00Z')",
    )
    execute(
        settings,
        "insert into postings (job_seeker_id, company, title, is_sample, updated_at)"
        " values ('alice', 'Alder & Finch', 'Platform Engineer', true, '2026-11-21T12:00:00Z')",
    )
    applications = "select id, company, title, is_sample, created_at, updated_at from applications"
    postings = "select id, company, title, is_sample, created_at, updated_at from postings"
    before = execute(settings, applications), execute(settings, postings)

    onboard(client, token())

    assert (execute(settings, applications), execute(settings, postings)) == before
    [(seeded_at, last_seen_at)] = execute(settings, "select samples_seeded_at, last_seen_at from job_seekers")
    assert seeded_at.isoformat() == "2026-11-20T12:00:00+00:00"
    assert last_seen_at > seeded_at


def test_records_when_the_job_seeker_was_last_seen(settings, client, token):
    onboard(client, token())
    execute(settings, "update job_seekers set last_seen_at = '2026-11-01T00:00:00Z'")

    onboard(client, token())

    [(created_at, last_seen_at)] = execute(settings, "select created_at, last_seen_at from job_seekers")
    assert last_seen_at >= created_at


def test_is_sample_cannot_be_set_by_the_client(client, token):
    res = client.post(
        "/applications", json={"company": "Ramp", "title": "Engineer", "is_sample": True}, headers=token()
    )
    assert res.status_code == 422


def test_concurrent_calls_record_the_job_seeker_once(settings, client, token):
    headers = token()
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(lambda _: onboard(client, headers), range(8)))

    assert execute(settings, "select job_seeker_id from job_seekers") == [("alice",)]
    assert execute(settings, "select 1 from applications") == []
