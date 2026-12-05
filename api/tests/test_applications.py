import time
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from psycopg import sql

from tests.conftest import TEST_SCHEMA

NEW = {"company": "Ramp", "title": "Staff Engineer"}


def connect(settings):
    conn = psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True)
    conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
    return conn


def create(client, headers, **fields):
    res = client.post("/applications", json={**NEW, **fields}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# Auth


def test_requires_a_token(client):
    assert client.get("/applications").status_code == 401


@pytest.mark.parametrize(
    "overrides",
    [
        {"exp": int(time.time()) - 1},
        {"aud": "someone-else"},
        {"iss": "someone-else"},
    ],
)
def test_rejects_expired_or_foreign_tokens(client, token, overrides):
    assert client.get("/applications", headers=token(**overrides)).status_code == 401


def test_rejects_tokens_signed_with_another_secret(client):
    import jwt

    forged = jwt.encode(
        {"sub": "alice", "aud": "bigfoot-api", "iss": "bigfoot-web", "exp": int(time.time()) + 60},
        "not-the-secret-but-just-as-long-as-one",
        algorithm="HS256",
    )
    assert client.get("/applications", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


# Create


def test_create_applies_defaults(client, token):
    app = create(client, token())
    assert app["status"] == "active" and app["outcome"] is None


def test_an_application_is_applied_to_the_posting_unless_another_source_is_sent(client, token):
    assert create(client, token())["source"] == "posting"
    referred = create(client, token(), source="referral")
    assert referred["source"] == "referral"
    assert [a["source"] for a in client.get("/applications", headers=token()).json()] == ["posting", "referral"]


def test_a_source_is_one_of_the_choices(client, token):
    res = client.post("/applications", json={**NEW, "source": "applied"}, headers=token())
    assert res.status_code == 422
    assert res.json()["detail"][0]["loc"] == ["body", "source"]


def test_patch_changes_the_source_but_never_clears_it(client, token):
    app = create(client, token())
    url = f"/applications/{app['id']}"
    assert client.patch(url, json={"source": "cold_contact"}, headers=token()).json()["source"] == "cold_contact"
    res = client.patch(url, json={"source": None}, headers=token())
    assert res.status_code == 422 and "source cannot be cleared" in res.text
    # The UI always sends the job seeker's local date; this server default is the UTC date.
    assert app["applied_on"] == datetime.now(UTC).date().isoformat()
    assert app["interviews"] == []


def test_create_trims_text_and_blanks_become_null(client, token):
    app = create(client, token(), company="  Ramp  ", posting_url="   ", salary=" $240k + equity ")
    assert app["company"] == "Ramp"
    assert app["posting_url"] is None
    assert app["salary"] == "$240k + equity"


@pytest.mark.parametrize(
    "fields",
    [
        {"company": "   "},
        {"title": ""},
        {"posting_url": "ramp.com/jobs"},
        {"posting_url": "javascript:alert(1)"},
        {"status": "saved"},
        {"status": "closed"},  # an outcome is required when Closed
        {"status": "closed", "outcome": "waiting"},  # Waiting is derived, never an outcome
        {"outcome": "offer"},  # an outcome only goes with Closed
        {"location": "Toronto"},  # a location is a choice, not free text
        {"location": "remote", "office_days": 2},  # office days only go with Hybrid
        {"location": "hybrid", "office_days": 5},
        {"location": "hybrid", "office_days": 0},
        {"office_days": 3},
        {"closed_on": "2026-11-16"},  # a closed date only goes with Closed
        {"outcome_note": "They went with an internal candidate."},  # and so does an outcome note
        {
            "status": "closed",
            "outcome": "no_offer",
            "cause": "rejected",
            "applied_on": "2026-11-10",
            "closed_on": "2026-11-09",
        },
        {"status": "closed", "outcome": "no_offer", "cause": "rejected", "outcome_note": "x" * 2001},
        {"stage": "offer"},  # replaced by status and outcome
        {"next_round": "technical"},  # replaced by interviews
        {"job_seeker_id": "mallory"},
    ],
)
def test_create_rejects_invalid_fields(client, token, fields):
    res = client.post("/applications", json={**NEW, **fields}, headers=token())
    assert res.status_code == 422


@pytest.mark.parametrize(
    "fields",
    [
        {"company": "x" * 201},
        {"title": "x" * 201},
        {"salary": "x" * 101},
        {"posting_url": "https://example.com/" + "x" * 2029},
    ],
)
def test_create_and_patch_reject_text_that_is_too_long(client, token, fields):
    assert client.post("/applications", json={**NEW, **fields}, headers=token()).status_code == 422
    app = create(client, token())
    assert client.patch(f"/applications/{app['id']}", json=fields, headers=token()).status_code == 422


def test_create_accepts_text_at_the_maximum_length(client, token):
    app = create(
        client,
        token(),
        company="c" * 200,
        title="t" * 200,
        salary="s" * 100,
        posting_url="https://example.com/" + "x" * 2028,
    )
    assert len(app["company"]) == 200 and len(app["posting_url"]) == 2048


@pytest.mark.usefixtures("fresh_schema")
def test_the_database_rejects_text_that_is_too_long(settings):
    with connect(settings) as conn, pytest.raises(psycopg.errors.CheckViolation):
        conn.execute("insert into applications (job_seeker_id, company, title) values ('alice', %s, 'x')", ("x" * 201,))


def test_a_job_seeker_can_have_at_most_1000_applications(settings, client, token):
    with connect(settings) as conn:
        conn.execute(
            "insert into applications (job_seeker_id, company, title)"
            " select 'alice', 'c', 't' from generate_series(1, 999)"
        )
    create(client, token())

    res = client.post("/applications", json=NEW, headers=token())

    assert res.status_code == 409
    assert "1,000 applications" in res.json()["detail"]
    assert client.post("/applications", json=NEW, headers=token("bob")).status_code == 201


def test_create_accepts_every_field(client, token):
    app = create(
        client,
        token(),
        posting_url="https://ramp.com/careers/123",
        location="hybrid",
        office_days=3,
        applied_on="2026-10-02",
        status="closed",
        outcome="no_offer",
        cause="position_filled",
    )
    assert (app["status"], app["outcome"], app["cause"]) == ("closed", "no_offer", "position_filled")
    assert (app["location"], app["office_days"]) == ("hybrid", 3)
    assert app["is_waiting"] is False and app["waiting_since"] is None


# Read


def test_list_returns_only_the_callers_applications(client, token):
    create(client, token("alice"), company="Alice Co")
    create(client, token("bob"), company="Bob Co")
    companies = [a["company"] for a in client.get("/applications", headers=token("alice")).json()]
    assert companies == ["Alice Co"]


# Update


def test_patch_changes_only_the_fields_sent(client, token):
    app = create(client, token(), location="remote")
    res = client.patch(f"/applications/{app['id']}", json={"salary": "$200k"}, headers=token())
    assert res.status_code == 200
    updated = res.json()
    assert updated["salary"] == "$200k"
    assert updated["location"] == "remote"
    assert updated["updated_at"] > app["updated_at"]


def test_patch_null_clears_an_optional_field(client, token):
    app = create(client, token(), location="remote")
    res = client.patch(f"/applications/{app['id']}", json={"location": None}, headers=token())
    assert res.json()["location"] is None


def test_patch_sets_office_days_on_a_hybrid_location(client, token):
    app = create(client, token(), location="hybrid")
    url = f"/applications/{app['id']}"
    res = client.patch(url, json={"office_days": 2}, headers=token())
    assert (res.json()["location"], res.json()["office_days"]) == ("hybrid", 2)


def test_patch_leaving_hybrid_clears_the_office_days(client, token):
    app = create(client, token(), location="hybrid", office_days=3)
    res = client.patch(f"/applications/{app['id']}", json={"location": "in_office"}, headers=token())
    assert (res.json()["location"], res.json()["office_days"]) == ("in_office", None)


def test_patch_refuses_office_days_on_a_location_that_is_not_hybrid(client, token):
    app = create(client, token(), location="remote")
    res = client.patch(f"/applications/{app['id']}", json={"office_days": 2}, headers=token())
    assert res.status_code == 422
    assert "hybrid" in res.json()["detail"]


@pytest.mark.usefixtures("fresh_schema")
def test_the_database_refuses_office_days_without_hybrid(settings):
    with connect(settings) as conn, pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(
            "insert into applications (job_seeker_id, company, title, location, office_days)"
            " values ('alice', 'c', 't', 'remote', 2)"
        )


def test_patch_finishes_and_reopens_an_application(client, token):
    app = create(client, token())
    url = f"/applications/{app['id']}"
    closed = client.patch(
        url, json={"status": "closed", "outcome": "no_offer", "cause": "withdrawn"}, headers=token()
    ).json()
    assert (closed["status"], closed["outcome"], closed["cause"]) == ("closed", "no_offer", "withdrawn")
    # The outcome and cause can change while Closed.
    changed = client.patch(url, json={"outcome": "offer", "cause": "declined_offer"}, headers=token()).json()
    assert (changed["outcome"], changed["cause"]) == ("offer", "declined_offer")
    # Reopening clears the outcome and the cause.
    reopened = client.patch(url, json={"status": "active"}, headers=token()).json()
    assert (reopened["status"], reopened["outcome"], reopened["cause"]) == ("active", None, None)


def test_closing_with_no_offer_needs_no_cause(client, token):
    app = create(client, token())
    closed = client.patch(
        f"/applications/{app['id']}", json={"status": "closed", "outcome": "no_offer"}, headers=token()
    )
    assert (closed.json()["outcome"], closed.json()["cause"]) == ("no_offer", None)


@pytest.mark.parametrize(
    ("sent", "message"),
    [
        ({"outcome": "offer", "cause": "rejected"}, "cause with an offer is accepted or declined_offer"),
        ({"outcome": "no_offer", "cause": "accepted"}, "cause accepted goes with an offer"),
        ({"outcome": "no_offer", "cause": "declined_offer"}, "cause declined_offer goes with an offer"),
    ],
)
def test_a_cause_that_does_not_go_with_the_outcome_is_refused(client, token, sent, message):
    app = create(client, token())
    res = client.patch(f"/applications/{app['id']}", json={"status": "closed", **sent}, headers=token())
    assert res.status_code == 422 and message in res.text


def test_a_cause_on_an_active_application_is_refused(client, token):
    app = create(client, token())
    res = client.patch(f"/applications/{app['id']}", json={"cause": "no_response"}, headers=token())
    assert res.status_code == 422 and res.json()["detail"] == "cause is only for a closed application"
    # Switching a Closed application's outcome leaves its old cause behind unless the cause changes too.
    closed = create(client, token(), status="closed", outcome="no_offer", cause="no_response")
    res = client.patch(f"/applications/{closed['id']}", json={"outcome": "offer"}, headers=token())
    assert res.status_code == 422 and res.json()["detail"] == "cause with an offer is accepted or declined_offer"


@pytest.mark.parametrize(
    "changes", [{"status": "closed"}, {"outcome": "offer"}, {"status": "active", "outcome": "offer"}]
)
def test_patch_needs_an_outcome_exactly_when_closed(client, token, changes):
    app = create(client, token())
    assert client.patch(f"/applications/{app['id']}", json=changes, headers=token()).status_code == 422


@pytest.mark.parametrize("field", ["company", "title", "applied_on", "status"])
def test_patch_cannot_clear_a_required_field(client, token, field):
    app = create(client, token())
    res = client.patch(f"/applications/{app['id']}", json={field: None}, headers=token())
    assert res.status_code == 422


def test_patch_someone_elses_application_is_not_found(client, token):
    app = create(client, token("alice"))
    res = client.patch(f"/applications/{app['id']}", json={"company": "Mine now"}, headers=token("bob"))
    assert res.status_code == 404
    assert client.get("/applications", headers=token("alice")).json()[0]["company"] == "Ramp"


# Delete


def test_delete_removes_the_application(client, token):
    app = create(client, token())
    assert client.delete(f"/applications/{app['id']}", headers=token()).status_code == 204
    assert client.get("/applications", headers=token()).json() == []


def test_delete_someone_elses_application_is_not_found(client, token):
    app = create(client, token("alice"))
    assert client.delete(f"/applications/{app['id']}", headers=token("bob")).status_code == 404
    assert len(client.get("/applications", headers=token("alice")).json()) == 1


def test_the_api_has_no_stage_or_rounds(client, token):
    app = create(client, token())
    assert not {"stage", "previous_round", "next_round", "next_round_at"} & app.keys()


# Closed date and outcome note


def utc_today():
    return datetime.now(UTC).date()


def test_create_closed_dates_it_today_unless_a_closed_date_is_sent(client, token):
    closed = create(client, token(), status="closed", outcome="no_offer", cause="rejected")
    assert closed["closed_on"] == utc_today().isoformat()
    dated = create(
        client,
        token(),
        applied_on="2026-10-20",
        status="closed",
        outcome="no_offer",
        cause="rejected",
        closed_on="2026-11-16",
        outcome_note="  They went with an internal candidate.  ",
    )
    assert (dated["closed_on"], dated["outcome_note"]) == ("2026-11-16", "They went with an internal candidate.")
    # Applied for after today (in UTC), so today can't be its closed date: it gets none.
    ahead = create(
        client, token(), applied_on=(utc_today() + timedelta(days=1)).isoformat(), status="closed", outcome="offer"
    )
    assert ahead["closed_on"] is None
    assert create(client, token())["closed_on"] is None


def test_closing_sets_the_closed_date_and_reopening_clears_it_with_the_outcome_note(client, token):
    app = create(client, token(), applied_on="2026-10-20")
    url = f"/applications/{app['id']}"
    closed = client.patch(
        url, json={"status": "closed", "outcome": "no_offer", "cause": "rejected"}, headers=token()
    ).json()
    assert closed["closed_on"] == utc_today().isoformat()
    noted = client.patch(
        url, json={"closed_on": "2026-11-16", "outcome_note": "They went with an internal candidate."}, headers=token()
    ).json()
    assert (noted["closed_on"], noted["outcome_note"]) == ("2026-11-16", "They went with an internal candidate.")
    # Changing the outcome while Closed keeps the closed date.
    assert (
        client.patch(url, json={"outcome": "no_offer", "cause": "withdrawn"}, headers=token()).json()["closed_on"]
        == "2026-11-16"
    )
    reopened = client.patch(url, json={"status": "active"}, headers=token()).json()
    assert (reopened["outcome"], reopened["closed_on"], reopened["outcome_note"]) == (None, None, None)


def test_closing_keeps_a_closed_date_sent_with_it(client, token):
    app = create(client, token(), applied_on="2026-10-20")
    res = client.patch(
        f"/applications/{app['id']}",
        json={"status": "closed", "outcome": "offer", "closed_on": "2026-11-02"},
        headers=token(),
    )
    assert res.json()["closed_on"] == "2026-11-02"


def test_the_closed_date_can_be_cleared_and_the_outcome_note_blanked(client, token):
    app = create(client, token(), status="closed", outcome="no_offer", cause="rejected", outcome_note="Not now.")
    url = f"/applications/{app['id']}"
    cleared = client.patch(url, json={"closed_on": None, "outcome_note": "   "}, headers=token()).json()
    assert (cleared["closed_on"], cleared["outcome_note"]) == (None, None)


@pytest.mark.parametrize(
    "changes",
    [
        {"closed_on": "2026-10-19"},  # before applying
        {"closed_on": (datetime.now(UTC).date() + timedelta(days=2)).isoformat()},  # in the future everywhere
        {"applied_on": "2026-11-17"},  # applying after it ended
        {"outcome_note": "x" * 2001},
    ],
)
def test_patch_keeps_the_closed_date_between_applying_and_today(client, token, changes):
    app = create(
        client,
        token(),
        applied_on="2026-10-20",
        status="closed",
        outcome="no_offer",
        cause="rejected",
        closed_on="2026-11-16",
    )
    res = client.patch(f"/applications/{app['id']}", json=changes, headers=token())
    assert res.status_code == 422


def test_tomorrow_in_utc_is_a_closed_date_for_time_zones_ahead_of_it(client, token):
    app = create(client, token(), status="closed", outcome="no_offer", cause="rejected")
    tomorrow = (utc_today() + timedelta(days=1)).isoformat()
    assert client.patch(f"/applications/{app['id']}", json={"closed_on": tomorrow}, headers=token()).status_code == 200


@pytest.mark.parametrize("changes", [{"closed_on": "2026-11-16"}, {"outcome_note": "Not now."}])
def test_patch_refuses_a_closed_date_or_outcome_note_on_an_active_application(client, token, changes):
    app = create(client, token(), applied_on="2026-10-20")
    res = client.patch(f"/applications/{app['id']}", json=changes, headers=token())
    assert res.status_code == 422
    assert "only for a closed application" in res.json()["detail"]


def test_a_script_sending_the_old_status_or_date_names_gets_a_422_naming_the_new_one(client, token):
    app = create(client, token())
    sent = client.post("/applications", json={"company": "c", "title": "t", "status": "in_progress"}, headers=token())
    assert sent.status_code == 422
    assert sent.json()["detail"][0]["msg"] == "Value error, status in_progress is now active"
    patched = client.patch(f"/applications/{app['id']}", json={"done_on": "2026-11-16"}, headers=token())
    assert patched.status_code == 422
    assert patched.json()["detail"][0]["msg"] == "Value error, done_on is now closed_on"


@pytest.mark.usefixtures("fresh_schema")
@pytest.mark.parametrize(
    "columns",
    [
        "status, closed_on) values ('alice', 'c', 't', 'active', '2026-11-16'",
        "status, outcome_note) values ('alice', 'c', 't', 'active', 'Not now.'",
        "applied_on, status, outcome, closed_on)"
        " values ('alice', 'c', 't', '2026-11-10', 'closed', 'offer', '2026-11-09'",
    ],
)
def test_the_database_keeps_the_closed_date_and_outcome_note_to_closed_applications(settings, columns):
    with connect(settings) as conn, pytest.raises(psycopg.errors.CheckViolation):
        conn.execute(f"insert into applications (job_seeker_id, company, title, {columns})")


# A posting isn't an application (docs/adr/0012)


@pytest.mark.parametrize("path", ["/applications", "/applications/from-link"])
def test_an_application_is_never_added_without_being_applied_to(client, token, path):
    res = client.post(
        path, json={**NEW, "posting_url": "https://jobs.example.com/1", "status": "posting"}, headers=token()
    )
    assert res.status_code == 422, res.text


def test_an_application_never_loses_its_applied_date(client, token):
    applied = create(client, token())
    for changes in ({"status": "posting"}, {"applied_on": None}):
        res = client.patch(f"/applications/{applied['id']}", json=changes, headers=token())
        assert res.status_code == 422, res.text


@pytest.mark.usefixtures("fresh_schema")
@pytest.mark.parametrize(
    "insert",
    [
        "insert into applications (job_seeker_id, company, title, status) values ('alice', 'A', 'B', 'posting')",
        "insert into applications (job_seeker_id, company, title, applied_on) values ('alice', 'A', 'B', null)",
    ],
)
def test_the_database_keeps_applications_applied_to(settings, insert):
    with connect(settings) as conn, pytest.raises((psycopg.errors.CheckViolation, psycopg.errors.NotNullViolation)):
        conn.execute(insert)
