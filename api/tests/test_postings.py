"""Postings (GLOSSARY.md, docs/adr/0012): roles a company advertises that the job seeker saves to apply
to, and Mark applied, which turns one into an application with the same id."""

from datetime import UTC, datetime, timedelta

import psycopg
import pytest

from tests.test_applications import connect

NEW = {"company": "Ramp", "title": "Staff Engineer"}
EVERY_FIELD = {
    **NEW,
    "posting_url": "https://jobs.example.com/ramp/1",
    "location": "hybrid",
    "office_days": 3,
    "salary": "$180k",
}


def save(client, headers, **fields):
    res = client.post("/postings", json={**NEW, **fields}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def utc_today():
    return datetime.now(UTC).date()


def test_needs_a_token(client):
    assert client.get("/postings").status_code == 401
    assert client.post("/postings", json=NEW).status_code == 401


def test_saves_a_posting_with_every_field(client, token):
    posting = save(client, token(), **EVERY_FIELD)
    assert {key: posting[key] for key in EVERY_FIELD} == EVERY_FIELD
    assert posting["is_sample"] is False
    assert not {"applied_on", "status", "interviews"} & posting.keys()
    assert client.get(f"/postings/{posting['id']}", headers=token()).json() == posting


@pytest.mark.parametrize(
    "fields",
    [
        {"company": "  "},
        {"posting_url": "jobs.example.com"},
        {"location": "remote", "office_days": 2},
        {"applied_on": "2026-11-02"},
        {"status": "active"},
    ],
)
def test_save_checks_the_body(client, token, fields):
    assert client.post("/postings", json={**NEW, **fields}, headers=token()).status_code == 422


def test_lists_only_the_callers_postings_newest_first(client, token):
    first = save(client, token(), company="First")
    second = save(client, token(), company="Second")
    save(client, token("bob"), company="Bob's")
    assert [p["id"] for p in client.get("/postings", headers=token()).json()] == [second["id"], first["id"]]
    # A posting is never an application.
    assert client.get("/applications", headers=token()).json() == []


def test_a_job_seeker_can_have_at_most_1000_postings(settings, client, token):
    with connect(settings) as conn:
        conn.execute(
            "insert into postings (job_seeker_id, company, title) select 'alice', 'c', 't' from generate_series(1, 999)"
        )
    save(client, token())
    res = client.post("/postings", json=NEW, headers=token())
    assert (res.status_code, "1,000 postings" in res.json()["detail"]) == (409, True)
    save(client, token("bob"))


def test_edit_changes_only_the_fields_sent(client, token):
    posting = save(client, token(), **EVERY_FIELD)
    res = client.patch(f"/postings/{posting['id']}", json={"title": "Principal", "salary": None}, headers=token())
    assert res.status_code == 200, res.text
    edited = res.json()
    assert (edited["title"], edited["salary"], edited["company"], edited["office_days"]) == (
        "Principal",
        None,
        "Ramp",
        3,
    )


def test_edit_leaving_hybrid_clears_the_office_days_and_refuses_them_elsewhere(client, token):
    posting = save(client, token(), **EVERY_FIELD)
    url = f"/postings/{posting['id']}"
    assert client.patch(url, json={"location": "remote"}, headers=token()).json()["office_days"] is None
    assert client.patch(url, json={"office_days": 2}, headers=token()).status_code == 422


@pytest.mark.parametrize("field", ["company", "title"])
def test_edit_cannot_clear_a_required_field(client, token, field):
    posting = save(client, token())
    assert client.patch(f"/postings/{posting['id']}", json={field: None}, headers=token()).status_code == 422


def test_delete_removes_the_posting(client, token):
    posting = save(client, token())
    assert client.delete(f"/postings/{posting['id']}", headers=token()).status_code == 204
    assert client.get("/postings", headers=token()).json() == []


def test_someone_elses_posting_is_not_found(client, token):
    posting = save(client, token("bob"))
    url = f"/postings/{posting['id']}"
    assert client.get(url, headers=token()).status_code == 404
    assert client.patch(url, json={"title": "x"}, headers=token()).status_code == 404
    assert client.post(f"{url}/apply", json={}, headers=token()).status_code == 404
    assert client.delete(url, headers=token()).status_code == 404
    assert client.get(url, headers=token("bob")).status_code == 200


# Mark applied


def test_mark_applied_turns_it_into_an_application_with_the_same_id_and_every_field(client, token):
    posting = save(client, token(), **EVERY_FIELD)
    res = client.post(f"/postings/{posting['id']}/apply", json={}, headers=token())
    assert res.status_code == 201, res.text
    application = res.json()
    assert application["id"] == posting["id"]
    assert {key: application[key] for key in EVERY_FIELD} == EVERY_FIELD
    assert (application["status"], application["applied_on"]) == ("active", utc_today().isoformat())
    assert (application["is_waiting"], application["interviews"]) == (True, [])
    assert application["source"] == "posting"
    # It is no longer a posting, and its old address says so.
    assert client.get("/postings", headers=token()).json() == []
    assert client.get(f"/postings/{posting['id']}", headers=token()).status_code == 404
    assert [a["id"] for a in client.get("/applications", headers=token()).json()] == [posting["id"]]
    assert client.post(f"/postings/{posting['id']}/apply", json={}, headers=token()).status_code == 404


def test_mark_applied_keeps_an_applied_date_sent_but_never_one_in_the_future(client, token):
    posting = save(client, token())
    url = f"/postings/{posting['id']}/apply"
    future = (utc_today() + timedelta(days=2)).isoformat()
    assert client.post(url, json={"applied_on": future}, headers=token()).status_code == 422
    assert client.get(f"/postings/{posting['id']}", headers=token()).status_code == 200
    res = client.post(url, json={"applied_on": "2026-11-02"}, headers=token())
    assert (res.status_code, res.json()["applied_on"]) == (201, "2026-11-02")


def test_mark_applied_keeps_a_sample_a_sample(settings, client, token):
    with connect(settings) as conn:
        posting_id = conn.execute(
            "insert into postings (job_seeker_id, company, title, is_sample) values ('alice', 'A', 'B', true)"
            " returning id"
        ).fetchone()[0]
    application = client.post(f"/postings/{posting_id}/apply", json={}, headers=token()).json()
    assert application["is_sample"] is True


def test_mark_applied_is_refused_when_the_job_seeker_has_the_most_applications(settings, client, token):
    posting = save(client, token())
    with connect(settings) as conn:
        conn.execute(
            "insert into applications (job_seeker_id, company, title)"
            " select 'alice', 'c', 't' from generate_series(1, 1000)"
        )
    res = client.post(f"/postings/{posting['id']}/apply", json={}, headers=token())
    assert res.status_code == 409
    # Nothing moved: the posting is still there.
    assert client.get(f"/postings/{posting['id']}", headers=token()).status_code == 200


@pytest.mark.usefixtures("fresh_schema")
@pytest.mark.parametrize(
    "insert",
    [
        "insert into postings (job_seeker_id, company, title) values ('alice', ' ', 'B')",
        "insert into postings (job_seeker_id, company, title, location, office_days)"
        " values ('alice', 'A', 'B', 'remote', 2)",
        "insert into postings (job_seeker_id, company, title, posting_url) values ('alice', 'A', 'B', 'nope')",
    ],
)
def test_the_database_checks_a_posting(settings, insert):
    with connect(settings) as conn, pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(insert)
