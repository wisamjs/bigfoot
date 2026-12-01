"""scripts/check-comments.py: the comment rules for the files ESLint doesn't lint."""

import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "check-comments.py"
spec = importlib.util.spec_from_file_location("check_comments", SCRIPT)
assert spec is not None and spec.loader is not None
check_comments = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_comments)


def lines(path: str, source: str) -> list[int]:
    """The line of each problem found in `source`."""
    return [int(problem.split(":")[1]) for problem in check_comments.problems(path, source)]


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("api/app/x.py", "x = 1\n# Read once (BIG-12).\n"),
        ("api/app/x.py", 'def f():\n    """Read once (BIG-12)."""\n'),
        ("api/app/x.py", 'class A:\n    """BIG-12: a class."""\n'),
        ("src/app/globals.css", "a {}\n/* Lighter (BIG-12) */\n"),
        ("src/app/globals.css", "a {}\n/*\n * Lighter\n * (BIG-12)\n */\n"),
        ("scripts/x.sql", "select 1;\n-- Read once (BIG-12)\n"),
        ("scripts/x.sh", "echo hi\n# Read once (BIG-12)\n"),
        (".github/workflows/ci.yml", "on: push\n# Read once (BIG-12)\n"),
        ("api/pyproject.toml", "[tool]\n# Read once (BIG-12)\n"),
    ],
)
def test_a_ticket_number_in_a_comment_fails(path: str, source: str) -> None:
    assert lines(path, source) == [2]


@pytest.mark.parametrize("term", ["TODO", "FIXME", "xxx", "Hack"])
@pytest.mark.parametrize(
    ("path", "comment"),
    [("api/app/x.py", "# {}: later"), ("src/app/globals.css", "/* {}: later */"), ("x.sql", "-- {}"), ("x.sh", "# {}")],
)
def test_a_warning_term_in_a_comment_fails(path: str, comment: str, term: str) -> None:
    assert lines(path, "x = 1\n" + comment.format(term) + "\n") == [2]


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("api/app/x.py", 'name = "BIG-12"\nitem = "TODO list"\n'),
        ("api/app/x.py", "# A hacker's todos, and BIG as a word.\n"),
        ("x.sql", "select '-- BIG-12';\n"),
        ("x.sh", 'echo "# BIG-12"\ncolour="#fff"\n'),
        ("src/app/globals.css", 'a { content: "BIG-12"; }\n'),
        ("README.md", "# Fixed in BIG-12. TODO\n"),
    ],
)
def test_strings_and_other_files_pass(path: str, source: str) -> None:
    assert lines(path, source) == []


@pytest.mark.parametrize(
    "comment",
    ["#!/usr/bin/env bash BIG-12", "# noqa: E501 BIG-12", "# type: ignore[misc] BIG-12", "# eslint-disable BIG-12"],
)
def test_a_directive_is_never_checked(comment: str) -> None:
    assert lines("api/app/x.py", comment + "\nx = 1\n") == []


def test_a_migration_is_never_checked() -> None:
    assert lines("supabase/migrations/20260101000000_x.sql", "-- Read once (BIG-12)\n") == []


def test_the_repo_passes() -> None:
    assert check_comments.main([]) == 0


def test_a_named_file_it_does_not_check_or_that_is_gone_is_skipped(capsys: pytest.CaptureFixture[str]) -> None:
    assert check_comments.main(["README.md", "src/app/globals.css", "no/such/file.py"]) == 0
    assert capsys.readouterr().out == ""


@pytest.mark.parametrize(
    ("path", "comment"),
    [
        ("api/app/x.py", "# Shows “Saved” after a save."),
        ("api/app/x.py", '# The "Add application" button.'),
        ("src/app/globals.css", "/* The “Saved” toast. */"),
        ("x.sql", '-- Says "Done".'),
        ("x.sh", "# Prints “Ready”."),
    ],
)
def test_quoted_copy_in_a_comment_fails(path: str, comment: str) -> None:
    assert lines(path, "x = 1\n" + comment + "\n") == [2]


@pytest.mark.parametrize(
    ("path", "comment"),
    [
        ("api/app/x.py", '# The empty state\'s heading, and the "id" field.'),
        ("src/app/globals.css", '/* The "x-y" token. */'),
        ("x.sh", '# Reads "$HOME".'),
        ("x.sh", '# As CODING_STANDARDS.md ("Comments") and AGENTS.md, "Verify", say.'),
    ],
)
def test_a_comment_that_names_the_ui_passes(path: str, comment: str) -> None:
    assert lines(path, "x = 1\n" + comment + "\n") == []


THREE = {
    "api/app/x.py": "x = 1\n# One.\n# Two.\n# Three.\n",
    "docstring.py": 'def f():\n    """One.\n\n    Three.\n    """\n',
    "src/app/globals.css": "a {}\n/*\n * One.\n * Two.\n * Three.\n */\n",
    "x.sql": "select 1;\n-- One.\n-- Two.\n-- Three.\n",
    "x.sh": "echo hi\n# One.\n# Two.\n# Three.\n",
}
FOUR = {
    "api/app/x.py": "x = 1\n# One.\n# Two.\n# Three.\n# Four.\n",
    "docstring.py": 'def f():\n    """One.\n\n    Three.\n    Four.\n    """\n',
    "src/app/globals.css": "a {}\n/*\n * One.\n * Two.\n * Three.\n * Four.\n */\n",
    "x.sql": "select 1;\n-- One.\n-- Two.\n-- Three.\n-- Four.\n",
    "x.sh": "echo hi\n# One.\n# Two.\n# Three.\n# Four.\n",
}


@pytest.mark.parametrize("path", THREE)
def test_a_comment_at_the_line_limit_passes(path: str) -> None:
    assert lines(path, THREE[path]) == []


@pytest.mark.parametrize("path", FOUR)
def test_a_comment_over_the_line_limit_fails(path: str) -> None:
    assert lines(path, FOUR[path]) == [2]


@pytest.mark.parametrize(
    "source",
    [
        "x = 1  # One.\ny = 2  # Two.\nz = 3  # Three.\nw = 4  # Four.\n",
        "# One.\n# Two.\n\n# Three.\n# Four.\n",
        "# One.\n# Two.\n# Three.\n# noqa: E501\nx = 1\n",
    ],
)
def test_trailing_comments_or_a_break_start_a_new_block(source: str) -> None:
    assert lines("api/app/x.py", source) == []


def test_yaml_comments_are_not_capped() -> None:
    assert lines(".github/workflows/ci.yml", "on: push\n# One.\n# Two.\n# Three.\n# Four.\n") == []
