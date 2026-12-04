"""Interviews (GLOSSARY.md): the list on an application, Unscheduled and Cancelled interviews, and the derived
Waiting data."""

from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from psycopg import sql

from tests.conftest import TEST_SCHEMA

PAST = (datetime.now(UTC) - timedelta(days=3)).replace(microsecond=0)
LONG_PAST = PAST - timedelta(days=4)
FUTURE = (datetime.now(UTC) + timedelta(days=2)).replace(microsecond=0)
# Adding an interview needs at least one participant.
RECRUITER = [{"role": "Recruiter"}]


def create_application(client, headers, **fields):
    res = client.post("/applications", json={"company": "Ramp", "title": "Staff Engineer", **fields}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def add(
    client, headers, application, category="technical", at=PAST, title=None, participants=RECRUITER, cancelled=False
):
    body = {
        "category": category,
        "title": title or category.replace("_", " ").title(),
        "at": None if at is None else at.isoformat(),
        "cancelled": cancelled,
        "participants": participants,
    }
    res = client.post(f"/applications/{application['id']}/interviews", json=body, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def reread(client, headers, application):
    res = client.get("/applications", headers=headers)
    assert res.status_code == 200, res.text
    return next(a for a in res.json() if a["id"] == application["id"])


# Create and read


def test_an_interview_has_a_required_category_title_and_date_and_time(client, token):
    app = create_application(client, token())
    dated = add(client, token(), app, "system_design", FUTURE, title="  Retrospective System Design ")
    assert dated["application_id"] == app["id"] and dated["completed"] is False
    assert (dated["category"], dated["title"]) == ("system_design", "Retrospective System Design")


# A key left out, unlike `at: null`, is refused, so an old script never adds an Unscheduled interview by mistake.
@pytest.mark.parametrize("at", [None, "2026-11-20", "", "not a date"])
def test_create_needs_a_date_and_time_or_null(client, token, at):
    app = create_application(client, token())
    body = {
        "category": "technical",
        "title": "Technical",
        "participants": RECRUITER,
        **({} if at is None else {"at": at}),
    }
    res = client.post(f"/applications/{app['id']}/interviews", json=body, headers=token())
    assert res.status_code == 422
    assert [e["loc"] for e in res.json()["detail"]] == [["body", "at"]]


def test_every_category_is_accepted_and_categories_can_repeat(client, token):
    app = create_application(client, token())
    for category in [
        "recruiter", "hiring_manager", "technical", "system_design", "project_deep_dive", "people_management",
        "project_delivery", "collaboration", "culture", "decision_maker", "technical",
    ]:  # fmt: skip
        add(client, token(), app, category)
    assert len(client.get(f"/applications/{app['id']}/interviews", headers=token()).json()) == 11


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"title": "Technical", "at": FUTURE.isoformat()},
        {"category": "technical", "at": FUTURE.isoformat()},
        {"category": "technical", "title": "  ", "at": FUTURE.isoformat()},
        {"category": "technical", "title": "x" * 201, "at": FUTURE.isoformat()},
        {"category": "onsite_loop", "title": "Onsite", "at": FUTURE.isoformat()},
        {"category": None, "title": "Technical", "at": FUTURE.isoformat()},
        # `kind` was renamed to `category` with no alias (docs/adr/0007).
        {"kind": "technical", "title": "Technical", "at": FUTURE.isoformat()},
        {"kind": "technical", "category": "technical", "title": "Technical", "at": FUTURE.isoformat()},
    ],
)
def test_create_rejects_invalid_interviews(client, token, body):
    app = create_application(client, token())
    assert client.post(f"/applications/{app['id']}/interviews", json=body, headers=token()).status_code == 422


def test_interviews_are_ordered_by_date_alone(client, token):
    app = create_application(client, token())
    add(client, token(), app, "hiring_manager", FUTURE)
    add(client, token(), app, "technical", PAST)
    titles = [i["title"] for i in client.get(f"/applications/{app['id']}/interviews", headers=token()).json()]
    assert titles == ["Technical", "Hiring Manager"]
    assert [i["title"] for i in reread(client, token(), app)["interviews"]] == titles


def test_completed_is_derived_from_the_date(client, token):
    app = create_application(client, token())
    add(client, token(), app, "recruiter", PAST)
    add(client, token(), app, "technical", FUTURE)
    interviews = reread(client, token(), app)["interviews"]
    assert [i["completed"] for i in interviews] == [True, False]


# Update and delete


def test_patch_changes_the_category_title_and_date(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", FUTURE)
    url = f"/applications/{app['id']}/interviews/{interview['id']}"
    changed = client.patch(url, json={"category": "hiring_manager"}, headers=token()).json()
    assert (changed["category"], changed["title"], changed["at"]) == ("hiring_manager", "Technical", interview["at"])
    renamed = client.patch(url, json={"title": " Strategic Alignment "}, headers=token()).json()
    assert (renamed["category"], renamed["title"]) == ("hiring_manager", "Strategic Alignment")
    moved = client.patch(url, json={"at": PAST.isoformat()}, headers=token()).json()
    assert datetime.fromisoformat(moved["at"]) == PAST and moved["completed"] is True
    for body in [{"category": None}, {"title": None}, {"title": " "}, {"kind": "technical"}]:
        assert client.patch(url, json=body, headers=token()).status_code == 422


def test_patch_cannot_drop_the_time(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", FUTURE)
    url = f"/applications/{app['id']}/interviews/{interview['id']}"
    res = client.patch(url, json={"at": "2026-11-20"}, headers=token())
    assert res.status_code == 422
    assert [e["loc"] for e in res.json()["detail"]] == [["body", "at"]]
    assert reread(client, token(), app)["interviews"][0]["at"] == interview["at"]


def test_a_missing_interview_is_not_found(client, token):
    app = create_application(client, token())
    url = f"/applications/{app['id']}/interviews/00000000-0000-0000-0000-000000000000"
    assert client.patch(url, json={"category": "culture"}, headers=token()).status_code == 404


# Interview notes


def notes_url(app, interview):
    return f"/applications/{app['id']}/interviews/{interview['id']}"


NOTES_FIELDS = ["what_they_asked", "how_it_went", "takeaway"]


@pytest.mark.parametrize("field", NOTES_FIELDS)
def test_each_notes_field_is_optional_and_can_be_added_changed_and_cleared_alone(client, token, field):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", PAST)
    assert all(interview[f] is None for f in NOTES_FIELDS)
    url = notes_url(app, interview)

    added = client.patch(url, json={field: "Asked about caching.\n\nDraw the diagram first."}, headers=token())
    assert added.json()[field] == "Asked about caching.\n\nDraw the diagram first."
    # Saving one field leaves the other two alone.
    assert all(added.json()[f] is None for f in NOTES_FIELDS if f != field)
    assert reread(client, token(), app)["interviews"][0][field] == added.json()[field]

    assert client.patch(url, json={field: "Went well."}, headers=token()).json()[field] == "Went well."
    # Changing another field leaves the notes alone.
    assert client.patch(url, json={"category": "culture"}, headers=token()).json()[field] == "Went well."
    assert client.patch(url, json={field: None}, headers=token()).json()[field] is None


def test_notes_can_be_given_when_adding_an_interview(client, token):
    app = create_application(client, token())
    body = {
        "category": "technical",
        "title": "Technical",
        "at": FUTURE.isoformat(),
        "participants": RECRUITER,
        "what_they_asked": "Why us?\nWhy now?",
        "how_it_went": "  Bring ID.\n",
        "takeaway": "Smile",
    }
    res = client.post(f"/applications/{app['id']}/interviews", json=body, headers=token())
    assert res.status_code == 201
    assert [res.json()[f] for f in NOTES_FIELDS] == ["Why us?\nWhy now?", "Bring ID.", "Smile"]


def test_the_old_notes_field_is_refused(client, token):
    app = create_application(client, token())
    url = notes_url(app, add(client, token(), app))
    assert client.patch(url, json={"notes": "Old"}, headers=token()).status_code == 422


@pytest.mark.parametrize("field", NOTES_FIELDS)
def test_blank_notes_are_stored_as_none(client, token, field):
    app = create_application(client, token())
    url = notes_url(app, add(client, token(), app))
    client.patch(url, json={field: "Something"}, headers=token())
    assert client.patch(url, json={field: " \n "}, headers=token()).json()[field] is None


@pytest.mark.parametrize(("field", "limit"), [("what_they_asked", 20_000), ("how_it_went", 20_000), ("takeaway", 500)])
def test_notes_fields_have_limits(client, token, field, limit):
    app = create_application(client, token())
    url = notes_url(app, add(client, token(), app))
    assert client.patch(url, json={field: "é" * limit}, headers=token()).json()[field] == "é" * limit
    assert client.patch(url, json={field: "x" * (limit + 1)}, headers=token()).status_code == 422
    assert reread(client, token(), app)["interviews"][0][field] == "é" * limit


def test_deleting_an_interview_deletes_all_its_notes(client, token, settings):
    app = create_application(client, token())
    kept = add(client, token(), app, "recruiter")
    gone = add(client, token(), app, "technical")
    notes = {"what_they_asked": "Q", "how_it_went": "Kept", "takeaway": "T"}
    client.patch(notes_url(app, kept), json=notes, headers=token())
    client.patch(notes_url(app, gone), json={f: "Gone" for f in NOTES_FIELDS}, headers=token())
    assert client.delete(notes_url(app, gone), headers=token()).status_code == 204
    with psycopg.connect(settings.database_url, prepare_threshold=None) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        rows = conn.execute("select what_they_asked, how_it_went, takeaway from interviews").fetchall()
    assert rows == [("Q", "Kept", "T")]


# Prep notes


def test_prep_notes_are_separate_from_notes_and_can_be_added_changed_and_cleared(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", FUTURE)
    assert interview["prep_notes"] is None
    url = notes_url(app, interview)

    added = client.patch(url, json={"prep_notes": "Review caching.\n\nAsk about on-call."}, headers=token())
    assert added.json()["prep_notes"] == "Review caching.\n\nAsk about on-call."
    assert added.json()["how_it_went"] is None
    assert reread(client, token(), app)["interviews"][0]["prep_notes"] == added.json()["prep_notes"]

    # Changing the notes, or another field, leaves the prep notes alone, and the other way round.
    notes_added = client.patch(url, json={"how_it_went": "Went well."}, headers=token())
    assert notes_added.json()["prep_notes"] == added.json()["prep_notes"]
    assert client.patch(url, json={"prep_notes": "Just this."}, headers=token()).json()["how_it_went"] == "Went well."
    assert client.patch(url, json={"prep_notes": None}, headers=token()).json()["prep_notes"] is None


def test_prep_notes_can_be_given_when_adding_an_interview(client, token):
    app = create_application(client, token())
    body = {
        "category": "technical",
        "title": "Technical",
        "at": FUTURE.isoformat(),
        "participants": RECRUITER,
        "prep_notes": "  Bring ID.\n",
    }
    res = client.post(f"/applications/{app['id']}/interviews", json=body, headers=token())
    assert res.status_code == 201 and res.json()["prep_notes"] == "Bring ID." and res.json()["how_it_went"] is None


def test_blank_prep_notes_are_stored_as_none(client, token):
    app = create_application(client, token())
    url = notes_url(app, add(client, token(), app))
    client.patch(url, json={"prep_notes": "Something"}, headers=token())
    assert client.patch(url, json={"prep_notes": " \n "}, headers=token()).json()["prep_notes"] is None


def test_prep_notes_have_the_same_generous_limit_as_notes(client, token):
    app = create_application(client, token())
    url = notes_url(app, add(client, token(), app))
    assert client.patch(url, json={"prep_notes": "é" * 20_000}, headers=token()).json()["prep_notes"] == "é" * 20_000
    assert client.patch(url, json={"prep_notes": "x" * 20_001}, headers=token()).status_code == 422
    assert reread(client, token(), app)["interviews"][0]["prep_notes"] == "é" * 20_000


def test_deleting_an_interview_deletes_its_prep_notes(client, token, settings):
    import psycopg

    from tests.conftest import TEST_SCHEMA

    app = create_application(client, token())
    kept = add(client, token(), app, "recruiter")
    gone = add(client, token(), app, "technical")
    client.patch(notes_url(app, kept), json={"prep_notes": "Kept"}, headers=token())
    client.patch(notes_url(app, gone), json={"prep_notes": "Gone"}, headers=token())
    assert client.delete(notes_url(app, gone), headers=token()).status_code == 204
    with psycopg.connect(settings.database_url, prepare_threshold=None) as conn:
        conn.execute(f'set search_path to "{TEST_SCHEMA}"')
        assert conn.execute("select prep_notes from interviews").fetchall() == [("Kept",)]


def test_delete_cancels_an_interview(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", FUTURE)
    assert client.delete(f"/applications/{app['id']}/interviews/{interview['id']}", headers=token()).status_code == 204
    assert reread(client, token(), app)["interviews"] == []
    assert client.delete(f"/applications/{app['id']}/interviews/{interview['id']}", headers=token()).status_code == 404


def test_deleting_an_application_deletes_its_interviews(client, token, settings):
    import psycopg

    from tests.conftest import TEST_SCHEMA

    app = create_application(client, token())
    add(client, token(), app)
    assert client.delete(f"/applications/{app['id']}", headers=token()).status_code == 204
    with psycopg.connect(settings.database_url, prepare_threshold=None) as conn:
        conn.execute(f'set search_path to "{TEST_SCHEMA}"')
        assert conn.execute("select count(*) from interviews").fetchone()[0] == 0


# Ownership


def test_other_job_seekers_cannot_touch_interviews(client, token):
    app = create_application(client, token("alice"))
    interview = add(client, token("alice"), app)
    base = f"/applications/{app['id']}/interviews"
    assert client.get(base, headers=token("bob")).status_code == 404
    body = {"category": "technical", "title": "Technical", "at": FUTURE.isoformat(), "participants": RECRUITER}
    assert client.post(base, json=body, headers=token("bob")).status_code == 404
    assert (
        client.patch(f"{base}/{interview['id']}", json={"category": "culture"}, headers=token("bob")).status_code == 404
    )
    assert client.delete(f"{base}/{interview['id']}", headers=token("bob")).status_code == 404
    assert len(reread(client, token("alice"), app)["interviews"]) == 1


def test_an_interview_is_found_only_under_its_own_application(client, token):
    mine = create_application(client, token())
    other = create_application(client, token(), company="Other")
    interview = add(client, token(), mine)
    url = f"/applications/{other['id']}/interviews/{interview['id']}"
    assert client.patch(url, json={"category": "culture"}, headers=token()).status_code == 404
    assert client.delete(url, headers=token()).status_code == 404


# Unscheduled (docs/adr/0009)


def test_null_adds_an_unscheduled_interview_last_in_the_order_added(client, token):
    app = create_application(client, token())
    first = add(client, token(), app, "people_management", None)
    add(client, token(), app, "recruiter", PAST)
    add(client, token(), app, "technical", FUTURE)
    second = add(client, token(), app, "culture", None)
    assert first["at"] is None and first["completed"] is False
    titles = [i["title"] for i in reread(client, token(), app)["interviews"]]
    assert titles == ["Recruiter", "Technical", first["title"], second["title"]]
    listed = client.get(f"/applications/{app['id']}/interviews", headers=token()).json()
    assert [i["title"] for i in listed] == titles


def test_patch_makes_an_interview_unscheduled_and_scheduled_again(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", FUTURE)
    url = f"/applications/{app['id']}/interviews/{interview['id']}"
    postponed = client.patch(url, json={"at": None}, headers=token())
    assert postponed.status_code == 200, postponed.text
    assert postponed.json()["at"] is None and postponed.json()["completed"] is False
    booked = client.patch(url, json={"at": PAST.isoformat()}, headers=token()).json()
    assert datetime.fromisoformat(booked["at"]) == PAST and booked["completed"] is True


def test_a_closed_application_refuses_a_new_interview_with_no_date_or_a_future_one(client, token):
    app = create_application(client, token(), status="closed", outcome="no_offer", cause="rejected")
    for at in (None, FUTURE.isoformat()):
        body = {"category": "technical", "title": "Technical", "at": at, "participants": RECRUITER}
        res = client.post(f"/applications/{app['id']}/interviews", json=body, headers=token())
        assert res.status_code == 422, at
    assert reread(client, token(), app)["interviews"] == []


# Cancelled and closing


def close(client, headers, app, **fields):
    return client.patch(
        f"/applications/{app['id']}",
        json={"status": "closed", "outcome": "no_offer", "cause": "rejected", **fields},
        headers=headers,
    )


def test_cancelling_keeps_the_date_and_is_never_completed_and_turning_it_off_gives_back_the_dates_status(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", PAST)
    url = f"/applications/{app['id']}/interviews/{interview['id']}"
    cancelled = client.patch(url, json={"cancelled": True}, headers=token())
    assert cancelled.status_code == 200, cancelled.text
    body = cancelled.json()
    assert (datetime.fromisoformat(body["at"]), body["cancelled"], body["completed"]) == (PAST, True, False)
    back = client.patch(url, json={"cancelled": False}, headers=token()).json()
    assert (back["cancelled"], back["completed"]) == (False, True)
    assert client.patch(url, json={"cancelled": None}, headers=token()).status_code == 422


def test_an_active_applications_interview_can_be_added_cancelled_with_or_without_a_date(client, token):
    app = create_application(client, token())
    for at in (None, FUTURE):
        interview = add(client, token(), app, at=at, cancelled=True)
        saved = None if interview["at"] is None else datetime.fromisoformat(interview["at"])
        assert (saved, interview["cancelled"], interview["completed"]) == (at, True, False)


def test_a_closed_applications_interview_is_cancelled_or_given_a_past_date_but_never_left_undated(client, token):
    app = create_application(client, token(), status="closed", outcome="no_offer", cause="rejected")
    dated = add(client, token(), app, "technical", PAST)
    url = f"/applications/{app['id']}/interviews/{dated['id']}"
    undated = client.patch(url, json={"at": None}, headers=token())
    assert undated.status_code == 422 and "cancelled" in undated.json()["detail"]
    future = client.patch(url, json={"at": FUTURE.isoformat()}, headers=token())
    assert future.status_code == 422 and "past" in future.json()["detail"]
    cancelled = client.patch(url, json={"cancelled": True}, headers=token()).json()
    assert datetime.fromisoformat(cancelled["at"]) == PAST and cancelled["cancelled"] is True
    tbd = client.patch(url, json={"at": None}, headers=token()).json()
    assert tbd["at"] is None and tbd["cancelled"] is True
    still_undated = client.patch(url, json={"cancelled": False}, headers=token())
    assert still_undated.status_code == 422
    completed = client.patch(url, json={"at": LONG_PAST.isoformat(), "cancelled": False}, headers=token()).json()
    assert datetime.fromisoformat(completed["at"]) == LONG_PAST and completed["completed"] is True


def test_closing_saves_each_answer_with_the_status_and_clears_no_date(client, token):
    app = create_application(client, token())
    happened = add(client, token(), app, "recruiter", None)
    undated = add(client, token(), app, "technical", None)
    dated = add(client, token(), app, "culture", FUTURE)
    kept = add(client, token(), app, "people_management", FUTURE)
    answers = [
        {"id": happened["id"], "at": PAST.isoformat()},
        {"id": undated["id"], "cancelled": True},
        {"id": dated["id"], "cancelled": True},
        {"id": kept["id"], "at": kept["at"]},
    ]
    res = close(client, token(), app, interviews=answers)
    assert res.status_code == 200, res.text
    closed = res.json()
    assert closed["status"] == "closed"
    after = {i["id"]: (i["at"], i["cancelled"]) for i in closed["interviews"]}
    happened_at, happened_cancelled = after[happened["id"]]
    assert datetime.fromisoformat(happened_at) == PAST and happened_cancelled is False
    assert after[undated["id"]] == (None, True)
    assert after[dated["id"]] == (dated["at"], True)
    assert after[kept["id"]] == (kept["at"], False)


def test_closing_without_answers_cancels_the_interviews_still_ahead_and_keeps_their_dates(client, token):
    app = create_application(client, token())
    unscheduled = add(client, token(), app, "recruiter", None)
    upcoming = add(client, token(), app, "technical", FUTURE)
    completed = add(client, token(), app, "culture", PAST)
    res = close(client, token(), app)
    assert res.status_code == 200, res.text
    after = {i["id"]: (i["at"], i["cancelled"]) for i in res.json()["interviews"]}
    assert after[unscheduled["id"]] == (None, True)
    assert after[upcoming["id"]] == (upcoming["at"], True)
    assert after[completed["id"]] == (completed["at"], False)


def test_reopening_leaves_cancelled_interviews_cancelled(client, token):
    app = create_application(client, token())
    add(client, token(), app, "recruiter", PAST)
    cancelled = add(client, token(), app, "technical", None)
    assert close(client, token(), app).status_code == 200
    reopened = client.patch(f"/applications/{app['id']}", json={"status": "active"}, headers=token()).json()
    again = next(i for i in reopened["interviews"] if i["id"] == cancelled["id"])
    assert (again["at"], again["cancelled"], again["completed"]) == (None, True, False)
    assert reopened["is_waiting"] is True


@pytest.mark.parametrize(
    "answer, message",
    [
        ("future", "past"),
        ("another", "isn't this application's"),
    ],
)
def test_closing_refuses_bad_answers_and_saves_nothing(client, token, answer, message):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", None)
    other = add(client, token(), create_application(client, token()), "recruiter", None)
    sent = {
        "future": {"id": interview["id"], "at": FUTURE.isoformat()},
        "another": {"id": other["id"], "at": PAST.isoformat()},
    }[answer]
    res = close(client, token(), app, interviews=[sent])
    assert res.status_code == 422 and message in res.json()["detail"]
    after = reread(client, token(), app)
    assert after["status"] == "active" and after["interviews"][0]["at"] is None
    assert after["interviews"][0]["cancelled"] is False


def test_answers_are_only_sent_when_closing_an_active_application(client, token):
    app = create_application(client, token(), status="closed", outcome="no_offer", cause="rejected")
    dated = add(client, token(), app, "technical", PAST)
    answers = [{"id": dated["id"], "cancelled": True}]
    res = client.patch(
        f"/applications/{app['id']}",
        json={"outcome": "no_offer", "cause": "withdrawn", "interviews": answers},
        headers=token(),
    )
    assert res.status_code == 422 and "only sent when closing" in res.json()["detail"]
    still_open = create_application(client, token())
    res = client.patch(f"/applications/{still_open['id']}", json={"interviews": []}, headers=token())
    assert res.status_code == 422


def test_answers_list_each_interview_once_with_a_date_or_cancelled(client, token):
    app = create_application(client, token())
    interview = add(client, token(), app, "technical", None)
    twice = [{"id": interview["id"], "cancelled": True}, {"id": interview["id"], "at": PAST.isoformat()}]
    assert close(client, token(), app, interviews=twice).status_code == 422
    assert close(client, token(), app, interviews=[{"id": interview["id"]}]).status_code == 422
    assert close(client, token(), app, interviews=[{"id": interview["id"], "at": None}]).status_code == 422
    assert close(client, token(), app, interviews=None).status_code == 422


# Waiting


def test_a_new_application_is_waiting_since_it_was_applied(client, token):
    app = create_application(client, token(), applied_on="2026-10-02")
    assert app["is_waiting"] is True and app["waiting_since"] == "2026-10-02"


def test_waiting_since_the_last_completed_interview(client, token):
    app = create_application(client, token(), applied_on="2026-10-02")
    add(client, token(), app, "recruiter", LONG_PAST)
    add(client, token(), app, "technical", PAST)
    waiting = reread(client, token(), app)
    assert waiting["is_waiting"] is True
    assert datetime.fromisoformat(waiting["waiting_since"]) == PAST


def test_an_upcoming_interview_ends_the_wait(client, token):
    app = create_application(client, token())
    add(client, token(), app, "technical", FUTURE)
    after = reread(client, token(), app)
    assert after["is_waiting"] is False and after["waiting_since"] is None


def test_an_unscheduled_interview_ends_the_wait(client, token):
    app = create_application(client, token())
    add(client, token(), app, "recruiter", PAST)
    add(client, token(), app, "people_management", None)
    after = reread(client, token(), app)
    assert after["is_waiting"] is False and after["waiting_since"] is None


def test_deleting_the_upcoming_interview_resumes_the_wait(client, token):
    app = create_application(client, token())
    add(client, token(), app, "recruiter", PAST)
    upcoming = add(client, token(), app, "technical", FUTURE)
    client.delete(f"/applications/{app['id']}/interviews/{upcoming['id']}", headers=token())
    after = reread(client, token(), app)
    assert after["is_waiting"] is True and datetime.fromisoformat(after["waiting_since"]) == PAST


def test_cancelling_the_upcoming_interview_resumes_the_wait_since_the_last_completed_one(client, token):
    app = create_application(client, token())
    add(client, token(), app, "recruiter", PAST)
    upcoming = add(client, token(), app, "technical", FUTURE)
    client.patch(f"/applications/{app['id']}/interviews/{upcoming['id']}", json={"cancelled": True}, headers=token())
    after = reread(client, token(), app)
    assert after["is_waiting"] is True and datetime.fromisoformat(after["waiting_since"]) == PAST


def test_a_closed_application_is_not_waiting(client, token):
    app = create_application(client, token(), status="closed", outcome="no_offer", cause="rejected")
    assert app["is_waiting"] is False and app["waiting_since"] is None


def test_nothing_is_written_on_read(client, token, settings):
    import psycopg

    from tests.conftest import TEST_SCHEMA

    app = create_application(client, token())
    add(client, token(), app, "technical", PAST)

    def stored():
        with psycopg.connect(settings.database_url, prepare_threshold=None) as conn:
            conn.execute(f'set search_path to "{TEST_SCHEMA}"')
            return conn.execute("select a.updated_at, i.updated_at from applications a, interviews i").fetchall()

    before = stored()
    client.get("/applications", headers=token())
    assert stored() == before


def test_an_application_can_have_at_most_50_interviews(settings, client, token):
    application = create_application(client, token())
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        conn.execute(
            "insert into interviews (application_id, category, title, at)"
            " select %s, 'technical', 'Technical', now() from generate_series(1, 49)",
            (application["id"],),
        )
    add(client, token(), application)

    body = {"category": "technical", "title": "Technical", "at": FUTURE.isoformat(), "participants": RECRUITER}
    res = client.post(f"/applications/{application['id']}/interviews", json=body, headers=token())

    assert res.status_code == 409
    assert "50 interviews" in res.json()["detail"]
    other = create_application(client, token())
    add(client, token(), other)


def test_a_posting_cannot_have_interviews(client, token):
    # a posting isn't an application, so it has nowhere to put one; Mark applied comes first.
    posting = client.post("/postings", json={"company": "Ramp", "title": "Engineer"}, headers=token()).json()
    body = {"category": "recruiter", "title": "Recruiter Screen", "at": None, "participants": RECRUITER}
    res = client.post(f"/applications/{posting['id']}/interviews", json=body, headers=token())
    assert res.status_code == 404, res.text
