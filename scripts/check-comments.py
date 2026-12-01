"""The comment rules (CODING_STANDARDS.md, "Comments") for the files ESLint doesn't lint: Python comments
and docstrings, and CSS, SQL, shell, YAML, and TOML comments. Settings come from comment-rules.json,
which eslint-rules/comments.mjs reads too, so both apply the same rules.

`npm run lint:api` checks every file; the pre-commit hook passes the staged ones, as paths from the
repo root. Prints each problem as `path:line: message` and exits 1 when there is one.
"""

import ast
import io
import json
import re
import subprocess
import sys
import tokenize
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parents[1]
SETTINGS = json.loads((ROOT / "comment-rules.json").read_text())
TICKET = re.compile(SETTINGS["ticket"])
WARNING = re.compile(r"\b(?:" + "|".join(map(re.escape, SETTINGS["warningTerms"])) + r")\b", re.IGNORECASE)
TICKET_MESSAGE = 'drop the ticket number: git blame and the PR hold its history (CODING_STANDARDS.md, "Comments")'
TERMS = [term.upper() for term in SETTINGS["warningTerms"]]
WARNING_MESSAGE = f"no {', '.join(TERMS[:-1])}, or {TERMS[-1]} in a comment: do it, or file a ticket"

# A string in quotes, so a `#` or `--` inside one isn't read as a comment.
QUOTED = re.compile(r"'[^']*'|\"(?:[^\"\\]|\\.)*\"")
HASH_COMMENT = re.compile(r"(?:^|\s)#(.*)$")
SQL_COMMENT = re.compile(r"--(.*)$")
CSS_COMMENT = re.compile(r"/\*(.*?)\*/", re.DOTALL)


class Comment(NamedTuple):
    line: int
    text: str
    # A docstring is prose, so it can't be a directive.
    directive_allowed: bool = True


def python_comments(source: str) -> Iterator[Comment]:
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            yield Comment(token.start[0], token.string[1:])
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef):
            docstring = ast.get_docstring(node, clean=False)
            if docstring is not None:
                yield Comment(node.body[0].lineno, docstring, directive_allowed=False)


def css_comments(source: str) -> Iterator[Comment]:
    for match in CSS_COMMENT.finditer(source):
        yield Comment(source.count("\n", 0, match.start()) + 1, match.group(1))


def line_comments(pattern: re.Pattern[str]) -> Callable[[str], Iterator[Comment]]:
    def comments(source: str) -> Iterator[Comment]:
        for number, line in enumerate(source.splitlines(), start=1):
            match = pattern.search(QUOTED.sub('""', line))
            if match:
                yield Comment(number, match.group(1))

    return comments


EXTRACTORS: dict[str, Callable[[str], Iterator[Comment]]] = {
    ".py": python_comments,
    ".css": css_comments,
    ".sql": line_comments(SQL_COMMENT),
    **dict.fromkeys([".sh", ".yml", ".yaml", ".toml", ".example"], line_comments(HASH_COMMENT)),
}


def is_directive(comment: Comment) -> bool:
    text = comment.text.strip()
    return comment.directive_allowed and any(text.startswith(directive) for directive in SETTINGS["directives"])


def is_checked(path: str) -> bool:
    ignored = any(path.startswith(folder) for folder in SETTINGS["ignore"])
    return Path(path).suffix in EXTRACTORS and not ignored


def problems(path: str, source: str) -> list[str]:
    """Each broken comment rule in `source`, as `path:line: message`."""
    if not is_checked(path):
        return []
    found = []
    for comment in EXTRACTORS[Path(path).suffix](source):
        if is_directive(comment):
            continue
        if TICKET.search(comment.text):
            found.append(f"{path}:{comment.line}: {TICKET_MESSAGE}")
        if WARNING.search(comment.text):
            found.append(f"{path}:{comment.line}: {WARNING_MESSAGE}")
    return found


def repo_files() -> list[str]:
    """Every file git tracks, or would: untracked files that aren't ignored count too."""
    listed = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    return [path for path in listed.stdout.splitlines() if is_checked(path) and (ROOT / path).is_file()]


def main(paths: list[str]) -> int:
    checked = [path for path in paths if is_checked(path) and (ROOT / path).is_file()] if paths else repo_files()
    found = [problem for path in checked for problem in problems(path, (ROOT / path).read_text())]
    for problem in found:
        print(problem)
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
