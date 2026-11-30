"""Adding from a posting link (BIG-284): what Add application's Add application and Save posting share. Reads
the posting on Ashby or Greenhouse into the details an application or a posting starts with."""

from collections.abc import Callable
from typing import Any

from fastapi import status
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app import job_boards
from app.domain import COMPANY_MAX_LENGTH, SALARY_MAX_LENGTH, TITLE_MAX_LENGTH
from app.models import URL_PATTERN, ErrorMessage, FromLink, PostingCreate, PostingProblem

PostingReader = Callable[[str], job_boards.Posting]


def posting_reader() -> PostingReader:
    """Reads a posting from its link. A dependency, so tests read saved fixtures instead of the network."""
    return job_boards.read


PROBLEMS = {
    "unsupported": "Bigfoot can only read Ashby and Greenhouse postings.",
    "not_found": "No posting at that link on {board}.",
    "unreachable": "{board} didn't answer with the posting.",
}
BOARD_NAMES = {"ashby": "Ashby", "greenhouse": "Greenhouse"}

DESCRIPTION = """

A `company` or `title` sent is saved instead of the posting's. When both are sent and the posting can't
be read, it is still added with them, keeping the link as its posting link when it is an http(s) URL.
Otherwise a link that gives no posting is answered with its `reason`.

The link is never fetched as given: only `jobs.ashbyhq.com`, `boards.greenhouse.io`, and
`job-boards.greenhouse.io` links are read, every request URL is built from the link's board and job id,
no redirect is followed, and a board has 10 seconds and 2 MB to answer."""


def responses(too_many: str) -> dict[int | str, dict[str, Any]]:
    """The OpenAPI responses of a from-link route, with its 409 for when the job seeker has too many."""
    return {
        409: {"model": ErrorMessage, "description": too_many},
        422: {
            "description": (
                "The body is invalid (a list of field errors), or the link isn't an Ashby or Greenhouse posting "
                "link, or the board has no such posting (`reason`)."
            ),
            "content": {
                "application/json": {
                    "schema": {
                        "anyOf": [
                            {"$ref": "#/components/schemas/HTTPValidationError"},
                            {"$ref": "#/components/schemas/PostingProblem"},
                        ]
                    }
                }
            },
        },
        502: {"model": PostingProblem, "description": "The board didn't answer with the posting (`unreachable`)."},
    }


def details(body: FromLink, read: PostingReader) -> dict[str, Any] | JSONResponse:
    """The details to add, read from the link under any typed company and title; or the problem to answer
    with, when the link gives no posting and the company and title weren't both typed."""
    try:
        return _from_posting(body, read(body.posting_url))
    except job_boards.PostingError as error:
        if body.company is None or body.title is None:
            return _problem(error)
        link = body.posting_url if URL_PATTERN.match(body.posting_url) else None
        return {"company": body.company, "title": body.title, "posting_url": link}


def _from_posting(body: FromLink, posting: job_boards.Posting) -> dict[str, Any]:
    """The posting's details, cut to what Bigfoot keeps. A posting whose details Bigfoot can't store is one it
    couldn't read."""
    salary = posting.salary if posting.salary and len(posting.salary) <= SALARY_MAX_LENGTH else None
    try:
        checked = PostingCreate(
            company=body.company or posting.company[:COMPANY_MAX_LENGTH],
            title=body.title or posting.title[:TITLE_MAX_LENGTH],
            posting_url=posting.url,
            location=posting.location,
            salary=salary,
        )
    except ValidationError:
        raise job_boards.PostingError("unreachable", posting.board) from None
    return checked.model_dump(exclude_none=True)


def _problem(error: job_boards.PostingError) -> JSONResponse:
    board = BOARD_NAMES[error.board] if error.board else ""
    problem = PostingProblem(detail=PROBLEMS[error.reason].format(board=board), reason=error.reason, board=error.board)
    code = status.HTTP_502_BAD_GATEWAY if error.reason == "unreachable" else 422
    return JSONResponse(status_code=code, content=problem.model_dump())
