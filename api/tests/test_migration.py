"""Migrations that change what job seekers already recorded: interviews, locations, interview dates and notes, closed
dates, interview categories, Shortlisted applications moving to postings, statuses, outcomes and causes,
interviews that didn't happen becoming Cancelled, and every application getting a source."""

from datetime import UTC

import psycopg
import pytest
from psycopg import sql

from tests.conftest import MIGRATIONS, TEST_SCHEMA

# They need the database at an earlier migration.
pytestmark = pytest.mark.usefixtures("fresh_schema")

MIGRATION = "20261113000000_give_applications_many_interviews.sql"
REQUIRE_DATE = "20261124000000_require_interview_date.sql"


@pytest.mark.rebuilds_schema
def test_existing_rounds_and_stages_become_interviews_status_and_outcome(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < MIGRATION]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        rows = [
            # name, stage, previous_round, next_round, next_round_at
            ("round", "in_progress", "recruiter_screen", "technical", "2026-11-20T15:00:00Z"),
            ("undated-round", "in_progress", None, "leadership", None),
            ("scheduled", "in_progress", "technical", "scheduled", "2026-11-21T15:00:00Z"),
            ("waiting", "in_progress", "onsite_loop", "waiting", "2026-11-01T15:00:00Z"),
            ("fresh", "in_progress", None, None, None),
            ("offer", "offer", "onsite_loop", None, None),
            ("rejected", "rejected", None, None, None),
            ("fit", "not_the_right_fit", None, None, None),
        ]
        for name, *rest in rows:
            conn.execute(
                "insert into applications (job_seeker_id, company, title, stage, previous_round, next_round,"
                " next_round_at) values ('alice', %s, 'Engineer', %s, %s, %s, %s)",
                (name, *rest),
            )

        conn.execute((MIGRATIONS / MIGRATION).read_text())

        statuses = {r[0]: r[1:] for r in conn.execute("select company, status, outcome from applications").fetchall()}
        interviews: dict[str, list] = {}
        for company, kind, at in conn.execute(
            "select a.company, i.kind, i.at from interviews i join applications a on a.id = i.application_id"
            " order by i.at nulls first, i.kind"
        ):
            interviews.setdefault(company, []).append((kind, at.astimezone(UTC).isoformat() if at else None))

    assert statuses["round"] == ("in_progress", None)
    assert statuses["offer"] == ("done", "offer")
    assert statuses["rejected"] == ("done", "rejected")
    assert statuses["fit"] == ("done", "not_the_right_fit")

    assert interviews["round"] == [("recruiter_screen", None), ("technical", "2026-11-20T15:00:00+00:00")]
    assert interviews["undated-round"] == [("leadership", None)]
    assert interviews["scheduled"] == [("technical", None), ("informal_chat", "2026-11-21T15:00:00+00:00")]
    assert interviews["waiting"] == [("onsite_loop", None)]  # waiting creates nothing
    assert "fresh" not in interviews
    assert interviews["offer"] == [("onsite_loop", None)]


LOCATION_MIGRATION = "20261123000000_make_location_a_choice.sql"


@pytest.mark.rebuilds_schema
def test_free_text_locations_become_a_location_choice_or_nothing(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < LOCATION_MIGRATION]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        typed = [" Remote ", "HYBRID", "In Office", "in-office", "Onsite", "on-site", "Toronto, ON", None]
        for location in typed:
            conn.execute(
                "insert into applications (job_seeker_id, company, title, location) values ('alice', %s, 't', %s)",
                (str(location), location),
            )

        conn.execute((MIGRATIONS / LOCATION_MIGRATION).read_text())

        locations = dict(conn.execute("select company, location from applications").fetchall())

    assert locations == {
        " Remote ": "remote",
        "HYBRID": "hybrid",
        "In Office": "in_office",
        "in-office": "in_office",
        "Onsite": "in_office",
        "on-site": "in_office",
        "Toronto, ON": None,
        "None": None,
    }


def _add_application(conn) -> str:
    return conn.execute(
        "insert into applications (job_seeker_id, company, title) values ('alice', 'Ramp', 'Engineer') returning id"
    ).fetchone()[0]


def test_the_database_stores_an_unscheduled_interview_without_a_date(settings):
    # ADR 0009 made `at` nullable again, after ADR 0005's NOT NULL.
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("set search_path to {}").format(sql.Identifier(TEST_SCHEMA)))
        application = _add_application(conn)
        row = conn.execute(
            "insert into interviews (application_id, category, title) values (%s, 'technical', 'Technical')"
            " returning at",
            (application,),
        ).fetchone()
        assert row[0] is None


@pytest.mark.rebuilds_schema
def test_the_date_migration_deletes_undated_interviews_and_keeps_dated_ones(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < REQUIRE_DATE]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        application = _add_application(conn)
        conn.execute(
            "insert into interviews (application_id, kind, at, notes)"
            " values (%s, 'technical', '2026-09-15T16:00:00Z', 'Draw the diagram first.')",
            (application,),
        )
        conn.execute(
            "insert into interviews (application_id, kind, notes) values (%s, 'recruiter_screen', 'Undated.')",
            (application,),
        )

        conn.execute((MIGRATIONS / REQUIRE_DATE).read_text())

        interviews = conn.execute("select kind, at, notes from interviews").fetchall()
        nullable = conn.execute(
            "select is_nullable from information_schema.columns"
            " where table_schema = %s and table_name = 'interviews' and column_name = 'at'",
            (TEST_SCHEMA,),
        ).fetchone()[0]

    assert [(kind, at.astimezone(UTC).isoformat(), notes) for kind, at, notes in interviews] == [
        ("technical", "2026-09-15T16:00:00+00:00", "Draw the diagram first.")
    ]
    assert nullable == "NO"


SPLIT_NOTES = "20261125000001_split_interview_notes.sql"


@pytest.mark.rebuilds_schema
def test_splitting_interview_notes_moves_existing_notes_unchanged_into_how_it_went(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < SPLIT_NOTES]
    schema = sql.Identifier(TEST_SCHEMA)
    written = "Asked about caching.\n\n- Why us?\n- Why now?\n\nNext time: draw the diagram first.  "
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        application = _add_application(conn)
        for kind, notes in [("technical", written), ("leadership", "é" * 20_000), ("recruiter_screen", None)]:
            conn.execute(
                "insert into interviews (application_id, kind, at, notes) values (%s, %s, '2026-09-15T16:00:00Z', %s)",
                (application, kind, notes),
            )

        conn.execute((MIGRATIONS / SPLIT_NOTES).read_text())

        rows = conn.execute(
            "select kind, what_they_asked, how_it_went, takeaway from interviews order by kind"
        ).fetchall()
        # The new columns keep their limits.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update interviews set takeaway = %s", ("x" * 501,))
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update interviews set what_they_asked = %s", ("x" * 20_001,))
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update interviews set how_it_went = %s", ("x" * 20_001,))

    assert rows == [
        ("leadership", None, "é" * 20_000, None),
        ("recruiter_screen", None, None, None),
        ("technical", None, written, None),
    ]


DONE_DATE = "20261126000000_add_done_date_and_outcome_note.sql"


@pytest.mark.rebuilds_schema
def test_the_done_date_migration_leaves_existing_done_applications_without_one(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < DONE_DATE]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        conn.execute(
            "insert into applications (job_seeker_id, company, title, status, outcome)"
            " values ('alice', 'Ended', 't', 'done', 'rejected'), ('alice', 'Going', 't', 'in_progress', null)"
        )

        conn.execute((MIGRATIONS / DONE_DATE).read_text())

        rows = conn.execute(
            "select company, status, done_on, outcome_note from applications order by company"
        ).fetchall()
        # No date is invented, and the new columns keep their rules.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set outcome_note = %s where company = 'Ended'", ("x" * 2001,))
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set done_on = applied_on where company = 'Going'")
        conn.execute("update applications set done_on = applied_on, outcome_note = 'Not now.' where company = 'Ended'")

    assert rows == [("Ended", "done", None, None), ("Going", "in_progress", None, None)]


CATEGORY = "20261127000000_replace_interview_kind_with_category_and_title.sql"

# The project's mapping table: every old kind, its label as the title, and its category.
KIND_TO_CATEGORY_AND_TITLE = {
    "informal_chat": ("recruiter", "Informal Chat"),
    "recruiter_screen": ("recruiter", "Recruiter Screen"),
    "hiring_manager": ("hiring_manager", "Hiring Manager"),
    "technical": ("technical", "Technical"),
    "coding_challenge": ("technical", "Coding Challenge"),
    "ai_assisted_coding_challenge": ("technical", "AI Assisted Coding Challenge"),
    "fe_system_design": ("system_design", "FE System Design"),
    "be_system_design": ("system_design", "BE System Design"),
    "technical_deep_dive": ("project_deep_dive", "Technical Deep-Dive"),
    "people_management": ("people_management", "People Management"),
    "leadership": ("people_management", "Leadership"),
    "behavioural": ("culture", "Behavioural"),
    "cross_functional_interview": ("collaboration", "Cross-Functional Interview"),
    "strategy_and_values_alignment": ("decision_maker", "Strategy & Values Alignment"),
    "onsite_loop": ("hiring_manager", "Onsite Loop"),
}


@pytest.mark.rebuilds_schema
def test_every_interview_kind_becomes_a_category_and_keeps_its_label_as_the_title(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < CATEGORY]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        application = _add_application(conn)
        for kind in KIND_TO_CATEGORY_AND_TITLE:
            conn.execute(
                "insert into interviews (application_id, kind, at, how_it_went)"
                " values (%s, %s, '2026-09-15T16:00:00Z', %s)",
                (application, kind, f"Notes on {kind}"),
            )

        conn.execute((MIGRATIONS / CATEGORY).read_text())

        rows = conn.execute("select category, title, how_it_went from interviews").fetchall()
        kind_left = conn.execute(
            "select count(*) from information_schema.columns"
            " where table_schema = %s and table_name = 'interviews' and column_name = 'kind'",
            (TEST_SCHEMA,),
        ).fetchone()[0]
        # Only the ten categories, and a title that isn't blank, are stored from now on.
        for column, value in [("category", "onsite_loop"), ("title", " "), ("title", "x" * 201)]:
            with pytest.raises(psycopg.errors.CheckViolation):
                conn.execute(sql.SQL("update interviews set {} = %s").format(sql.Identifier(column)), (value,))
        with pytest.raises(psycopg.errors.NotNullViolation):
            conn.execute("update interviews set title = null")
        conn.execute("update interviews set category = 'project_delivery', title = 'Delivery'")

    assert sorted(rows) == sorted(
        (category, title, f"Notes on {kind}") for kind, (category, title) in KIND_TO_CATEGORY_AND_TITLE.items()
    )
    assert kind_left == 0


SHORTLISTED = "20261203000000_add_shortlisted_status.sql"


@pytest.mark.rebuilds_schema
def test_the_shortlisted_migration_keeps_existing_applications_and_ties_the_applied_date_to_the_status(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < SHORTLISTED]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on, status, outcome)"
            " values ('alice', 'Ended', 't', '2026-11-01', 'done', 'rejected'),"
            " ('alice', 'Going', 't', '2026-11-02', 'in_progress', null)"
        )

        conn.execute((MIGRATIONS / SHORTLISTED).read_text())

        rows = conn.execute("select company, status, applied_on::text from applications order by company").fetchall()
        conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on, status)"
            " values ('alice', 'Later', 't', null, 'shortlisted')"
        )
        # Shortlisted has no applied date, and an applied application always has one.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute(
                "insert into applications (job_seeker_id, company, title, applied_on, status)"
                " values ('alice', 'Dated', 't', '2026-11-03', 'shortlisted')"
            )
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set applied_on = null where company = 'Going'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set status = 'shortlisted', outcome = null where company = 'Ended'")

    assert rows == [("Ended", "done", "2026-11-01"), ("Going", "in_progress", "2026-11-02")]


TO_POSTINGS = "20261204000000_move_shortlisted_applications_to_postings.sql"


@pytest.mark.rebuilds_schema
def test_every_shortlisted_application_becomes_a_posting_with_its_id_fields_and_saved_date(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < TO_POSTINGS]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        shortlisted = conn.execute(
            "insert into applications (job_seeker_id, company, title, posting_url, location, office_days, salary,"
            " applied_on, status, is_sample, created_at, updated_at)"
            " values ('alice', 'Ramp', 'Staff Engineer', 'https://jobs.example.com/1', 'hybrid', 3, '$180k',"
            " null, 'shortlisted', false, '2026-11-29T12:00:00Z', '2026-11-30T09:00:00Z'),"
            " ('bob', 'Sample Co', 'Engineer', null, null, null, null, null, 'shortlisted', true,"
            " '2026-11-28T12:00:00Z', '2026-11-28T12:00:00Z')"
            " returning id, job_seeker_id, company, title, posting_url, location, office_days, salary, is_sample,"
            " created_at, updated_at"
        ).fetchall()
        conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on, status, outcome)"
            " values ('alice', 'Ended', 't', '2026-11-01', 'done', 'rejected'),"
            " ('alice', 'Going', 't', '2026-11-02', 'in_progress', null)"
        )

        conn.execute((MIGRATIONS / TO_POSTINGS).read_text())

        postings = conn.execute(
            "select id, job_seeker_id, company, title, posting_url, location, office_days, salary, is_sample,"
            " created_at, updated_at from postings order by company"
        ).fetchall()
        applications = conn.execute(
            "select company, status, applied_on::text from applications order by company"
        ).fetchall()
        # An application is applied to again: never Shortlisted, never without an applied date.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set status = 'shortlisted' where company = 'Going'")
        with pytest.raises(psycopg.errors.NotNullViolation):
            conn.execute("update applications set applied_on = null where company = 'Going'")

    assert postings == sorted(shortlisted, key=lambda row: row[2])
    assert applications == [("Ended", "done", "2026-11-01"), ("Going", "in_progress", "2026-11-02")]


ACTIVE_AND_CLOSED = "20261205000000_rename_statuses_to_active_and_closed.sql"


@pytest.mark.rebuilds_schema
def test_the_rename_keeps_every_application_and_names_its_status_active_or_closed(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < ACTIVE_AND_CLOSED]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        # The values before the rename: these rows are what the migration finds.
        conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on, status, outcome, done_on,"
            " outcome_note) values"
            " ('alice', 'Going', 't', '2026-11-01', 'in_progress', null, null, null),"
            " ('alice', 'Dated', 't', '2026-11-02', 'done', 'rejected', '2026-11-20', 'Not now.'),"
            " ('alice', 'Undated', 't', '2026-11-03', 'done', 'offer', null, null)"
        )

        conn.execute((MIGRATIONS / ACTIVE_AND_CLOSED).read_text())

        rows = conn.execute(
            "select company, status, outcome, closed_on::text, outcome_note from applications order by company"
        ).fetchall()
        default = conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on) values ('alice', 'New', 't',"
            " '2026-11-04') returning status"
        ).fetchone()
        # The old values and the rules on the date and note hold under the new names.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set status = 'done' where company = 'Dated'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set closed_on = '2026-11-05' where company = 'Going'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set closed_on = '2026-10-01' where company = 'Dated'")

    assert rows == [
        ("Dated", "closed", "rejected", "2026-11-20", "Not now."),
        ("Going", "active", None, None, None),
        ("Undated", "closed", "offer", None, None),
    ]
    assert default == ("active",)


OUTCOME_AND_CAUSE = "20261206000000_split_outcome_into_outcome_and_cause.sql"
OLD_OUTCOMES = ["offer", "rejected", "position_filled", "withdrawn", "no_open_position", "not_the_right_fit"]


@pytest.mark.rebuilds_schema
def test_each_old_outcome_becomes_offer_or_no_offer_with_the_old_outcome_as_its_cause(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < OUTCOME_AND_CAUSE]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        # One Closed application per old outcome, and an Active one.
        for old in OLD_OUTCOMES:
            conn.execute(
                "insert into applications (job_seeker_id, company, title, applied_on, status, outcome)"
                " values ('alice', %s, 't', '2026-11-01', 'closed', %s)",
                (old, old),
            )
        conn.execute(
            "insert into applications (job_seeker_id, company, title, applied_on) values ('alice', 'going', 't',"
            " '2026-11-01')"
        )

        conn.execute((MIGRATIONS / OUTCOME_AND_CAUSE).read_text())

        rows = conn.execute("select company, status, outcome, cause from applications order by company").fetchall()
        # A cause only on a Closed application, and only with the outcome it goes with.
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set cause = 'rejected' where company = 'going'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set cause = 'declined_offer' where company = 'rejected'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set cause = 'rejected' where company = 'offer'")
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set outcome = 'rejected' where company = 'offer'")
        conn.execute("update applications set cause = 'declined_offer' where company = 'offer'")
        conn.execute("update applications set cause = 'no_response' where company = 'rejected'")

    assert rows == [
        ("going", "active", None, None),
        ("no_open_position", "closed", "no_offer", "no_open_position"),
        ("not_the_right_fit", "closed", "no_offer", "not_the_right_fit"),
        ("offer", "closed", "offer", None),
        ("position_filled", "closed", "no_offer", "position_filled"),
        ("rejected", "closed", "no_offer", "rejected"),
        ("withdrawn", "closed", "no_offer", "withdrawn"),
    ]


CANCELLED = "20261207000000_add_interview_cancelled.sql"


@pytest.mark.rebuilds_schema
def test_a_closed_applications_undated_interviews_become_cancelled_and_no_date_is_invented(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < CANCELLED]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        closed, active = (
            conn.execute(
                "insert into applications (job_seeker_id, company, title, applied_on, status, outcome)"
                " values ('alice', %s, 't', '2026-11-01', %s, %s) returning id",
                (company, status, outcome),
            ).fetchone()[0]
            for company, status, outcome in (("closed", "closed", "no_offer"), ("active", "active", None))
        )
        for application_id, title, at in (
            (closed, "didnt_happen", None),
            (closed, "completed", "2026-11-05T15:00:00Z"),
            (active, "unscheduled", None),
            (active, "scheduled", "2026-11-05T15:00:00Z"),
        ):
            conn.execute(
                "insert into interviews (application_id, category, title, at) values (%s, 'technical', %s, %s)",
                (application_id, title, at),
            )

        conn.execute((MIGRATIONS / CANCELLED).read_text())

        rows = conn.execute("select title, at is null, cancelled from interviews order by title").fetchall()

    assert rows == [
        ("completed", False, False),
        ("didnt_happen", True, True),
        ("scheduled", False, False),
        ("unscheduled", True, False),
    ]


SOURCE = "20261208000000_add_application_source.sql"


@pytest.mark.rebuilds_schema
def test_every_existing_application_gets_the_posting_source_and_no_other_value_is_stored(settings):
    before = [m for m in sorted(MIGRATIONS.glob("*.sql")) if m.name < SOURCE]
    schema = sql.Identifier(TEST_SCHEMA)
    with psycopg.connect(settings.database_url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(schema))
        conn.execute(sql.SQL("create schema {}").format(schema))
        conn.execute(sql.SQL("set search_path to {}").format(schema))
        for migration in before:
            conn.execute(migration.read_text())

        for company, status, outcome in (("going", "active", None), ("ended", "closed", "no_offer")):
            conn.execute(
                "insert into applications (job_seeker_id, company, title, applied_on, status, outcome)"
                " values ('alice', %s, 't', '2026-11-01', %s, %s)",
                (company, status, outcome),
            )

        conn.execute((MIGRATIONS / SOURCE).read_text())

        rows = conn.execute("select company, source from applications order by company").fetchall()
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("update applications set source = 'applied' where company = 'going'")
        with pytest.raises(psycopg.errors.NotNullViolation):
            conn.execute("update applications set source = null where company = 'going'")
        conn.execute("update applications set source = 'cold_contact' where company = 'going'")

    assert rows == [("ended", "posting"), ("going", "posting")]
