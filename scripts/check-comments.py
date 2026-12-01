"""The comment rules (CODING_STANDARDS.md, "Comments") for the files ESLint doesn't lint, from comment-rules.json,
which eslint-rules/comments.mjs reads too, so both apply the same rules.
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
QUOTED_COPY = re.compile(SETTINGS["quotedCopy"])
COPY_MESSAGE = (
    'name the UI this comment means, not the copy it shows: the code holds the copy (CODING_STANDARDS.md, "Comments")'
)
MAX_LINES = SETTINGS["maxLines"]
LONG_MESSAGE = (
    f"cut this comment to {MAX_LINES} lines or fewer: keep its reason, drop what the code already says"
    ' (CODING_STANDARDS.md, "Comments")'
)
# The comments the cap applies to; YAML and TOML comments are config notes, left uncapped.
CAPPED = {".py", ".css", ".sql", ".sh"}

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
    # A one-line comment alone on its line joins the one on the line under it in a block.
    joins: bool = False
    lines: int = 1


def text_lines(text: str) -> int:
    """The lines of a docstring's or block comment's text, less those holding only its opening or closing."""
    lines = text.split("\n")
    if re.fullmatch(r"\**\s*", lines[0]):
        lines.pop(0)
    if lines and not lines[-1].strip():
        lines.pop()
    return len(lines)


def python_comments(source: str) -> Iterator[Comment]:
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            yield Comment(token.start[0], token.string[1:], joins=token.line.lstrip().startswith("#"))
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef):
            docstring = ast.get_docstring(node, clean=False)
            if docstring is not None:
                yield Comment(node.body[0].lineno, docstring, directive_allowed=False, lines=text_lines(docstring))


def css_comments(source: str) -> Iterator[Comment]:
    for match in CSS_COMMENT.finditer(source):
        yield Comment(source.count("\n", 0, match.start()) + 1, match.group(1), lines=text_lines(match.group(1)))


def line_comments(pattern: re.Pattern[str]) -> Callable[[str], Iterator[Comment]]:
    def comments(source: str) -> Iterator[Comment]:
        for number, line in enumerate(source.splitlines(), start=1):
            # Blank each string in quotes, keeping its length, so the comment's text comes from the line as written.
            match = pattern.search(QUOTED.sub(lambda quoted: " " * len(quoted.group()), line))
            if match:
                yield Comment(number, line[match.start(1) :], joins=not line[: match.start()].strip())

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


def blocks(comments: list[Comment]) -> Iterator[list[Comment]]:
    """The comments in blocks: one-line comments alone on their lines, one under the next, are one block."""
    block: list[Comment] = []
    for comment in sorted(comments):
        if block and comment.joins and block[-1].joins and comment.line == block[-1].line + 1:
            block.append(comment)
            continue
        if block:
            yield block
        block = [comment]
    if block:
        yield block


def problems(path: str, source: str) -> list[str]:
    """Each broken comment rule in `source`, as `path:line: message`."""
    if not is_checked(path):
        return []
    suffix = Path(path).suffix
    comments = [comment for comment in EXTRACTORS[suffix](source) if not is_directive(comment)]
    found = []
    for comment in comments:
        for pattern, message in ((TICKET, TICKET_MESSAGE), (WARNING, WARNING_MESSAGE), (QUOTED_COPY, COPY_MESSAGE)):
            if pattern.search(comment.text):
                found.append(f"{path}:{comment.line}: {message}")
    if suffix in CAPPED:
        for block in blocks(comments):
            if sum(comment.lines for comment in block) > MAX_LINES:
                found.append(f"{path}:{block[0].line}: {LONG_MESSAGE}")
    return sorted(found, key=lambda problem: int(problem.split(":")[1]))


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
