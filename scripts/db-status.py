"""Fails when a migration in supabase/migrations/ hasn't been applied (docs/runbooks/database.md). Migrations are
compared by name, not version, as Supabase records them. `--schema preview_pr_<n>` works on a PR's Preview data
instead of `public`: `--apply` creates it and applies what it lacks, `--drop` deletes it."""

import os
import re
import sys
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg import sql

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "supabase" / "migrations"

# Any constant works; it only has to be the same for every run. Held while applying, so two
# deployments (or CI runs) building at once never apply the same migration twice.
APPLY_LOCK = 7_101_971

# bigfoot-prod's Supabase project ref: no Preview may ever reach it (docs/runbooks/database.md).
PRODUCTION_REF = "bvgfhfuofzfmjmqyraee"

# A PR's Preview data: never public or anything else.
PREVIEW_SCHEMA = re.compile(r"preview_pr_[1-9][0-9]*")


@dataclass(frozen=True)
class Target:
    """Where migrations go, and the table that records the ones applied there."""

    schema: str
    record: sql.Composable


PUBLIC = Target("public", sql.SQL("supabase_migrations.schema_migrations"))


def preview_target(schema: str) -> Target:
    if not PREVIEW_SCHEMA.fullmatch(schema):
        raise SystemExit(f"--schema must be preview_pr_<PR number>, got {schema!r}")
    return Target(schema, sql.Identifier(schema, "schema_migrations"))


def refuse_production(url: str) -> None:
    if PRODUCTION_REF in url:
        raise SystemExit("This is the Production database: a Preview must never reach it (docs/runbooks/database.md)")


def name(stem: str) -> str:
    """`20261111180000_rename_owner_id` -> `rename_owner_id`."""
    return stem.split("_", 1)[1]


def deploy_target(env: Mapping[str, str]) -> str | None:
    """The database a Vercel build applies migrations to, or None. Production fails without MIGRATIONS_DATABASE_URL
    rather than deploy an API that may need a migration prod lacks; a Preview build applies only when its environment
    sets one, and never to prod."""
    url = env.get("MIGRATIONS_DATABASE_URL", "").strip()
    match env.get("VERCEL_ENV"):
        case "production":
            if not url:
                raise SystemExit(
                    "MIGRATIONS_DATABASE_URL is not set in this Vercel project's Production environment, "
                    "so migrations can't be applied before deploying (see docs/runbooks/database.md)"
                )
            return url
        case "preview":
            refuse_production(url)
            return url or None
        case _:
            return None


def apply(conn: psycopg.Connection, target: Target, migrations: dict[str, Path], missing: list[str]) -> None:
    now = datetime.now(UTC)
    for i, migration in enumerate(missing):
        # Versions are unique: one second apart when several apply in the same run.
        version = (now + timedelta(seconds=i)).strftime("%Y%m%d%H%M%S")
        statements = migrations[migration].read_text()
        # Each in its own transaction: a failure leaves earlier migrations applied and recorded.
        with conn.transaction():
            conn.execute(sql.SQL("set local search_path to {}").format(sql.Identifier(target.schema)))
            conn.execute(statements)
            conn.execute(
                sql.SQL("insert into {} (version, name, statements) values (%s, %s, %s)").format(target.record),
                (version, migration, [statements]),
            )
        print(f"→ applied {migration}")


def create(conn: psycopg.Connection, target: Target) -> None:
    """A Preview schema and its record of migrations, as Supabase keeps one for public."""
    conn.execute(sql.SQL("create schema if not exists {}").format(sql.Identifier(target.schema)))
    conn.execute(
        sql.SQL(
            "create table if not exists {} (version text primary key, name text not null, statements text[])"
        ).format(target.record)
    )


def applied_names(conn: psycopg.Connection, target: Target) -> set[str]:
    return {row[0] for row in conn.execute(sql.SQL("select name from {}").format(target.record))}


def run(url: str, apply_missing: bool, target: Target = PUBLIC) -> list[str]:
    """Applies the missing migrations when asked; returns the ones still missing."""
    in_repo = {name(path.stem): path for path in sorted(MIGRATIONS.glob("*.sql"))}
    # autocommit, so each conn.transaction() is a real transaction rather than a savepoint.
    with psycopg.connect(url, prepare_threshold=None, autocommit=True) as conn:
        if apply_missing:
            conn.execute("select pg_advisory_lock(%s)", (APPLY_LOCK,))
            if target is not PUBLIC:
                create(conn, target)
        applied = applied_names(conn, target)
        # In filename order, so a migration never runs before one it builds on.
        missing = [migration for migration in in_repo if migration not in applied]
        if apply_missing:
            apply(conn, target, in_repo, missing)
            missing = []
    for migration in sorted(applied - in_repo.keys()):
        print(f"! applied to the database but not in supabase/migrations/: {migration}")
    if not missing:
        print(f"✓ all {len(in_repo)} migrations applied to {target.schema}")
    return missing


def drop(url: str, target: Target) -> None:
    with psycopg.connect(url, prepare_threshold=None, autocommit=True) as conn:
        conn.execute(sql.SQL("drop schema if exists {} cascade").format(sql.Identifier(target.schema)))
    print(f"Dropped {target.schema}")


def option(argv: list[str], flag: str) -> str | None:
    """The value after `flag`, or None when it isn't given."""
    if flag not in argv:
        return None
    i = argv.index(flag)
    if i + 1 >= len(argv):
        raise SystemExit(f"{flag} needs a value")
    return argv[i + 1]


def main(argv: list[str]) -> None:
    if "--deploy" in argv:
        url = deploy_target(os.environ)
        if url is None:
            env = os.environ.get("VERCEL_ENV", "not on Vercel")
            print(f"No migrations applied: this build has no MIGRATIONS_DATABASE_URL (VERCEL_ENV: {env})")
            return
        run(url, apply_missing=True)
        return

    schema = option(argv, "--schema")
    target = PUBLIC if schema is None else preview_target(schema)
    if "--drop" in argv and target is PUBLIC:
        raise SystemExit("--drop needs --schema preview_pr_<PR number>")

    load_dotenv(ROOT / ".env.local", override=False)
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("DATABASE_URL is not set (see .env.example)")
    if target is not PUBLIC:
        refuse_production(url)
    if "--drop" in argv:
        drop(url, target)
        return
    missing = run(url, apply_missing="--apply" in argv, target=target)
    if missing:
        for migration in missing:
            print(f"✗ not applied to the database: {migration}")
        sys.exit(f"\n{len(missing)} migration(s) missing. Apply them with `npm run db:status -- --apply`.")


if __name__ == "__main__":
    main(sys.argv[1:])
