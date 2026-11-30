"""Reading a job posting from its link on Ashby or Greenhouse (BIG-284): the company, title, location,
and salary that Add application fills in from a pasted link.

The readers are adapted from job-prep's `ashby.py` and `greenhouse.py`
(https://github.com/wisamjs/job-prep, MIT License, Copyright (c) 2026 Wisam), copied, not
imported: Bigfoot needs nothing outside this repo.

Safety: the pasted link is never fetched as given. `parse` accepts only the hosts below and a board and
job id of `[A-Za-z0-9_-]+` (an Ashby board may also have single dots inside it, as in `acme.io`,
BIG-296; a Greenhouse job id, digits only), and every request URL is built from those parts. `fetch`
follows no redirects, gives up after `TIMEOUT` seconds, and reads at most `MAX_BYTES`.
"""

import json
import re
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Literal
from urllib.parse import urlsplit

from app.domain import Location

Board = Literal["ashby", "greenhouse"]
# Why a link gave no posting: not an Ashby or Greenhouse posting link, no posting there (closed, removed,
# or a wrong id), or the board didn't answer with one (a timeout, a server error, a page Bigfoot can't read).
Reason = Literal["unsupported", "not_found", "unreachable"]

TIMEOUT = 10  # seconds, for the whole of one request
MAX_BYTES = 2 * 1024 * 1024
USER_AGENT = "Bigfoot (+https://github.com/wisamjs/bigfoot)"

ASHBY_HOST = "jobs.ashbyhq.com"
GREENHOUSE_HOSTS = frozenset({"boards.greenhouse.io", "job-boards.greenhouse.io"})
TOKEN = re.compile(r"[A-Za-z0-9_-]+")
# An Ashby board is often a company's domain (BIG-296): tokens joined by single dots, so never `.` or `..`.
ASHBY_BOARD = re.compile(r"[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*")
DIGITS = re.compile(r"[0-9]+")

GREENHOUSE_JOB_API = "https://boards-api.greenhouse.io/v1/boards/{board}/jobs/{job_id}?pay_transparency=true"
GREENHOUSE_BOARD_API = "https://boards-api.greenhouse.io/v1/boards/{board}"
ASHBY_APP_DATA = "window.__appData = "

CURRENCY_SYMBOLS = {"USD": "$", "CAD": "$", "AUD": "$", "NZD": "$", "EUR": "€", "GBP": "£"}
ASHBY_WORKPLACES: dict[str, Location] = {"Remote": "remote", "Hybrid": "hybrid", "OnSite": "in_office"}


class PostingError(Exception):
    """A link that gave no posting, and why. `board` is None for an unsupported link."""

    def __init__(self, reason: Reason, board: Board | None = None):
        super().__init__(reason)
        self.reason: Reason = reason
        self.board: Board | None = board


@dataclass(frozen=True)
class PostingLink:
    """A job posting link, reduced to the parts Bigfoot builds every request from."""

    board: Board
    board_token: str
    job_id: str

    @property
    def url(self) -> str:
        """The link in its plain form, which is what gets saved as the job posting."""
        if self.board == "ashby":
            return f"https://{ASHBY_HOST}/{self.board_token}/{self.job_id}"
        return f"https://job-boards.greenhouse.io/{self.board_token}/jobs/{self.job_id}"


@dataclass(frozen=True)
class Posting:
    board: Board
    company: str
    title: str
    location: Location | None
    salary: str | None
    url: str


Fetch = Callable[[str, Board], bytes]


def parse(link: str) -> PostingLink:
    """The board and job id of an Ashby (`https://jobs.ashbyhq.com/<board>/<job id>`) or Greenhouse
    (`https://boards.greenhouse.io/<board>/jobs/<job id>`, or `job-boards.`) link. A query, a fragment, a
    trailing slash, and Ashby's `/application` are ignored. Anything else is `unsupported`."""
    try:
        parts = urlsplit(link.strip())
        host = parts.hostname
    except ValueError:  # an unclosed IPv6 bracket or a bad port
        raise PostingError("unsupported") from None
    if parts.scheme not in ("http", "https") or parts.username is not None or parts.password is not None:
        raise PostingError("unsupported")
    segments = [segment for segment in parts.path.split("/") if segment]
    if host == ASHBY_HOST:
        if (
            len(segments) >= 2
            and segments[2:] in ([], ["application"])
            and ASHBY_BOARD.fullmatch(segments[0])
            and TOKEN.fullmatch(segments[1])
        ):
            return PostingLink("ashby", segments[0], segments[1])
    elif host in GREENHOUSE_HOSTS:
        if (
            len(segments) == 3
            and segments[1] == "jobs"
            and TOKEN.fullmatch(segments[0])
            and DIGITS.fullmatch(segments[2])
        ):
            return PostingLink("greenhouse", segments[0], segments[2])
    raise PostingError("unsupported")


class _NoRedirects(urllib.request.HTTPRedirectHandler):
    """A redirect isn't followed: it comes back as the HTTPError of its 3xx."""

    def redirect_request(self, *_args: Any, **_kwargs: Any) -> None:
        return None


_OPENER = urllib.request.build_opener(_NoRedirects)


def fetch(url: str, board: Board, *, timeout: float = TIMEOUT) -> bytes:
    """GET a URL Bigfoot built (never one pasted), within the time and size limits. The timeout covers the
    whole answer, checked as each piece arrives, and each wait for a piece. No posting there (a 404, 410, or
    redirect) is `not_found`; anything else that isn't a 200 within the limits is `unreachable`."""
    deadline = time.monotonic() + timeout
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with _OPENER.open(request, timeout=timeout) as response:
            body = b""
            while chunk := response.read1(64 * 1024):
                body += chunk
                if len(body) > MAX_BYTES or time.monotonic() > deadline:
                    raise PostingError("unreachable", board)
            return body
    except urllib.error.HTTPError as error:
        reason: Reason = "not_found" if error.code in (404, 410) or 300 <= error.code < 400 else "unreachable"
        raise PostingError(reason, board) from None
    except OSError:  # URLError, a timeout, a refused or reset connection
        raise PostingError("unreachable", board) from None


def read(link: str, fetch: Fetch = fetch) -> Posting:
    """The posting at an Ashby or Greenhouse link. Raises PostingError when there's none to read."""
    parsed = parse(link)
    return _read_ashby(parsed, fetch) if parsed.board == "ashby" else _read_greenhouse(parsed, fetch)


def _json(body: bytes, board: Board) -> Any:
    try:
        return json.loads(body)
    except ValueError:
        raise PostingError("unreachable", board) from None


def _text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def _read_greenhouse(link: PostingLink, fetch: Fetch) -> Posting:
    """From Greenhouse's Job Board API, which needs no auth to read. A job without a company name takes the
    board's name, then the board's token, title-cased."""
    job = _json(
        fetch(GREENHOUSE_JOB_API.format(board=link.board_token, job_id=link.job_id), "greenhouse"), "greenhouse"
    )
    title = _text(job.get("title")) if isinstance(job, dict) else ""
    if not title:
        raise PostingError("unreachable", "greenhouse")
    company = _text(job.get("company_name")) or _greenhouse_board_name(link, fetch) or link.board_token.title()
    location = job.get("location") if isinstance(job.get("location"), dict) else {}
    ranges = [r for r in job.get("pay_input_ranges") or [] if isinstance(r, dict)]
    return Posting(
        board="greenhouse",
        company=company,
        title=title,
        # Greenhouse has no workplace type: only a location that is plainly "Remote" says one.
        location="remote" if _text(location.get("name")).lower() == "remote" else None,
        salary=pay_range(ranges[0]) if ranges else None,
        url=link.url,
    )


def _greenhouse_board_name(link: PostingLink, fetch: Fetch) -> str:
    try:
        board = _json(fetch(GREENHOUSE_BOARD_API.format(board=link.board_token), "greenhouse"), "greenhouse")
    except PostingError:
        return ""
    return _text(board.get("name")) if isinstance(board, dict) else ""


def pay_range(pay: dict[str, Any]) -> str | None:
    """A Greenhouse pay range as text: {"min_cents": 15000000, "max_cents": 18000000, "currency_type": "CAD"}
    is "$150k–$180k CAD"."""
    currency = _text(pay.get("currency_type"))
    symbol = CURRENCY_SYMBOLS.get(currency, "")
    amounts = [_amount(cents, symbol) for cents in (pay.get("min_cents"), pay.get("max_cents")) if _is_number(cents)]
    text = " ".join(part for part in ("–".join(dict.fromkeys(amounts)), currency) if part)
    return text if amounts else None


def _is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool) and value >= 0


def _amount(cents: float, symbol: str) -> str:
    dollars = round(cents / 100)
    return f"{symbol}{dollars // 1000:,}k" if dollars % 1000 == 0 and dollars else f"{symbol}{dollars:,}"


def _read_ashby(link: PostingLink, fetch: Fetch) -> Posting:
    """From the posting's page, whose `window.__appData` JSON holds the organization and the posting: Ashby's
    posting API has no company name and no single-job endpoint. A page without a posting in it is closed."""
    data = app_data(fetch(link.url, "ashby").decode("utf-8", errors="replace"))
    posting = data.get("posting")
    if not posting:
        raise PostingError("not_found", "ashby")
    title = _text(posting.get("title")) if isinstance(posting, dict) else ""
    if not title:
        raise PostingError("unreachable", "ashby")
    organization = data.get("organization") if isinstance(data.get("organization"), dict) else {}
    # "$160K – $210K • Offers Bonus" is "$160K – $210K".
    salary = _text(posting.get("compensationTierSummary")).split(" • ")[0].strip()
    return Posting(
        board="ashby",
        company=_text(organization.get("name")) or link.board_token.title(),
        title=title,
        location=ASHBY_WORKPLACES.get(_text(posting.get("workplaceType"))),
        salary=salary or None,
        url=link.url,
    )


def app_data(page: str) -> dict[str, Any]:
    """The JSON an Ashby posting page embeds as `window.__appData`. Undocumented, so all of Bigfoot's
    reading of the page is here: a page without it, or with it broken, is `unreachable`."""
    start = page.find(ASHBY_APP_DATA)
    if start == -1:
        raise PostingError("unreachable", "ashby")
    try:
        data, _ = json.JSONDecoder().raw_decode(page, start + len(ASHBY_APP_DATA))
    except ValueError:
        raise PostingError("unreachable", "ashby") from None
    if not isinstance(data, dict):
        raise PostingError("unreachable", "ashby")
    return data
