"""Reading a job posting from its Ashby or Greenhouse link (BIG-284), from saved fixtures, never the network.
`fetch`'s limits are checked against a server on this machine."""

import json
import threading
import time
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

from app import job_boards
from app.job_boards import Posting, PostingError, PostingLink

FIXTURES = Path(__file__).parent / "fixtures" / "postings"
ASHBY_JOB = "2509c10c-7cc6-4675-8c7b-cd32ec81ea8b"
ASHBY_LINK = f"https://jobs.ashbyhq.com/dundermifflin/{ASHBY_JOB}"
GREENHOUSE_LINK = "https://job-boards.greenhouse.io/dundermifflin/jobs/4012345678"
# An Ashby board named for a company's domain (BIG-296).
DOTTED_ASHBY_LINK = "https://jobs.ashbyhq.com/dundermifflin.com/7c1e4b2a-9d3f-4e6a-8b5c-2f0a1d9e3b47"


def fixture(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


class Fetches:
    """A stand-in for `job_boards.fetch`: answers each URL from `pages`, a PostingError, or (for anything
    else) a failed test. Records what was asked for."""

    def __init__(self, pages: dict[str, bytes | PostingError]):
        self.pages = pages
        self.urls: list[str] = []

    def __call__(self, url: str, board: job_boards.Board) -> bytes:
        self.urls.append(url)
        page = self.pages.get(url)
        if page is None:
            pytest.fail(f"fetched an unexpected URL: {url}")
        if isinstance(page, PostingError):
            raise page
        return page


GREENHOUSE_API = "https://boards-api.greenhouse.io/v1/boards/dundermifflin/jobs/4012345678?pay_transparency=true"
GREENHOUSE_BOARD_API = "https://boards-api.greenhouse.io/v1/boards/dundermifflin"


def greenhouse_job(**changes) -> bytes:
    job = json.loads(fixture("greenhouse-job.json"))
    job.update(changes)
    return json.dumps(job).encode()


def ashby_page(app_data: object) -> bytes:
    return f"<html><script>window.__appData = {json.dumps(app_data)};</script></html>".encode()


# Links


@pytest.mark.parametrize(
    ("link", "parsed"),
    [
        (ASHBY_LINK, PostingLink("ashby", "dundermifflin", ASHBY_JOB)),
        (f"{ASHBY_LINK}/application", PostingLink("ashby", "dundermifflin", ASHBY_JOB)),
        (f"  {ASHBY_LINK}/?departmentId=abc#apply  ", PostingLink("ashby", "dundermifflin", ASHBY_JOB)),
        (f"http://JOBS.ashbyhq.com/dundermifflin/{ASHBY_JOB}", PostingLink("ashby", "dundermifflin", ASHBY_JOB)),
        (DOTTED_ASHBY_LINK, PostingLink("ashby", "dundermifflin.com", "7c1e4b2a-9d3f-4e6a-8b5c-2f0a1d9e3b47")),
        (f"https://jobs.ashbyhq.com/dunder.mifflin/{ASHBY_JOB}", PostingLink("ashby", "dunder.mifflin", ASHBY_JOB)),
        (
            f"https://jobs.ashbyhq.com/dunder-mifflin.co.uk/{ASHBY_JOB}",
            PostingLink("ashby", "dunder-mifflin.co.uk", ASHBY_JOB),
        ),
        (GREENHOUSE_LINK, PostingLink("greenhouse", "dundermifflin", "4012345678")),
        (
            "https://boards.greenhouse.io/dunder_mifflin-2/jobs/4012345678/?gh_src=x",
            PostingLink("greenhouse", "dunder_mifflin-2", "4012345678"),
        ),
    ],
)
def test_parses_ashby_and_greenhouse_links(link, parsed):
    assert job_boards.parse(link) == parsed


@pytest.mark.parametrize(
    "link",
    [
        "",
        "Northwind Labs",
        "jobs.ashbyhq.com/dundermifflin/123",  # no scheme
        "ftp://jobs.ashbyhq.com/dundermifflin/123",
        # A lookalike host, and a link whose host is another one behind userinfo.
        f"https://jobs.ashbyhq.com.evil.example/dundermifflin/{ASHBY_JOB}",
        f"https://jobs.ashbyhq.com@evil.example/dundermifflin/{ASHBY_JOB}",
        f"https://evil.example@jobs.ashbyhq.com/dundermifflin/{ASHBY_JOB}",
        f"https://ashbyhq.com/dundermifflin/{ASHBY_JOB}",
        # Private and local addresses are never a board's host.
        "http://127.0.0.1/dundermifflin/jobs/4012345678",
        "http://10.0.0.5/dundermifflin/123",
        "http://169.254.169.254/latest/meta-data",
        "http://localhost:8000/applications",
        "http://[::1]/dundermifflin/jobs/1",
        "http://[::1/broken",
        # The board and job id must be plain tokens (an Ashby board may have single dots inside it), and a
        # Greenhouse job id digits.
        "https://jobs.ashbyhq.com/dundermifflin",
        "https://jobs.ashbyhq.com/dunder%2F..%2Fmifflin/123",
        "https://jobs.ashbyhq.com/dundermifflin/123/apply",
        "https://jobs.ashbyhq.com/./123",
        "https://jobs.ashbyhq.com/../123",
        "https://jobs.ashbyhq.com/.acme/123",
        "https://jobs.ashbyhq.com/acme./123",
        "https://jobs.ashbyhq.com/acme..io/123",
        "https://jobs.ashbyhq.com/acme.io/123.4",
        "https://job-boards.greenhouse.io/dunder.mifflin/jobs/4012345678",
        "https://job-boards.greenhouse.io/dundermifflin/jobs/abc",
        "https://job-boards.greenhouse.io/dundermifflin/4012345678",
        "https://job-boards.greenhouse.io/dundermifflin/jobs/4012345678/extra",
        # A careers page that only carries the job id: the board can't be known from it.
        "https://www.dundermifflin.com/careers/?gh_jid=4012345678",
    ],
)
def test_anything_else_is_unsupported(link):
    with pytest.raises(PostingError) as error:
        job_boards.parse(link)
    assert (error.value.reason, error.value.board) == ("unsupported", None)


def test_an_unsupported_link_is_never_fetched():
    fetches = Fetches({})
    with pytest.raises(PostingError):
        job_boards.read("https://jobs.ashbyhq.com.evil.example/dundermifflin/123", fetches)
    assert fetches.urls == []


def test_the_plain_form_of_each_link():
    assert PostingLink("ashby", "dundermifflin", ASHBY_JOB).url == ASHBY_LINK
    assert PostingLink("ashby", "dundermifflin.com", "7c1e4b2a-9d3f-4e6a-8b5c-2f0a1d9e3b47").url == DOTTED_ASHBY_LINK
    assert PostingLink("greenhouse", "dundermifflin", "4012345678").url == GREENHOUSE_LINK


# Ashby


def test_reads_an_ashby_posting_from_its_page():
    fetches = Fetches({ASHBY_LINK: fixture("ashby-posting.html")})
    posting = job_boards.read(f"{ASHBY_LINK}/application?utm_source=x", fetches)
    assert posting == Posting(
        board="ashby",
        company="Dunder Mifflin",
        title="Engineering Manager, Enterprise",
        location="hybrid",
        salary="$160K – $210K",
        url=ASHBY_LINK,
    )
    # The page is fetched at the URL Bigfoot built, not the one pasted.
    assert fetches.urls == [ASHBY_LINK]


@pytest.mark.parametrize(
    ("workplace", "location"), [("Remote", "remote"), ("OnSite", "in_office"), ("Other", None), (None, None)]
)
def test_ashby_workplace_types_give_the_location(workplace, location):
    page = ashby_page(
        {"organization": {"name": "Dunder Mifflin"}, "posting": {"title": "Clerk", "workplaceType": workplace}}
    )
    assert job_boards.read(ASHBY_LINK, Fetches({ASHBY_LINK: page})).location == location


def test_an_ashby_posting_without_an_organization_or_pay_takes_the_board_and_no_salary():
    page = ashby_page({"posting": {"title": "Clerk"}})
    posting = job_boards.read(ASHBY_LINK, Fetches({ASHBY_LINK: page}))
    assert (posting.company, posting.salary) == ("Dundermifflin", None)


def test_an_ashby_page_without_a_posting_is_a_closed_one():
    with pytest.raises(PostingError) as error:
        job_boards.read(ASHBY_LINK, Fetches({ASHBY_LINK: fixture("ashby-closed.html")}))
    assert (error.value.reason, error.value.board) == ("not_found", "ashby")


@pytest.mark.parametrize(
    "page",
    [
        b"<html>Our job board is down for maintenance.</html>",
        b"<script>window.__appData = {broken</script>",
        b"<script>window.__appData = [1, 2];</script>",
        ashby_page({"posting": {"title": "  "}}),
        ashby_page({"posting": "Clerk"}),
    ],
)
def test_an_ashby_page_bigfoot_cant_read_is_unreachable(page):
    with pytest.raises(PostingError) as error:
        job_boards.read(ASHBY_LINK, Fetches({ASHBY_LINK: page}))
    assert (error.value.reason, error.value.board) == ("unreachable", "ashby")


# Greenhouse


def test_reads_a_greenhouse_posting_from_its_job_board_api():
    fetches = Fetches({GREENHOUSE_API: fixture("greenhouse-job.json")})
    posting = job_boards.read("https://boards.greenhouse.io/dundermifflin/jobs/4012345678?gh_src=abc", fetches)
    assert posting == Posting(
        board="greenhouse",
        company="Dunder Mifflin AI",
        title="Assistant to the Regional Manager, Scranton",
        location=None,
        salary="$55k–$65k USD",
        url=GREENHOUSE_LINK,
    )
    assert fetches.urls == [GREENHOUSE_API]


@pytest.mark.parametrize(
    ("name", "location"), [("Remote", "remote"), (" remote ", "remote"), ("Remote - Canada", None)]
)
def test_only_a_plainly_remote_greenhouse_location_gives_one(name, location):
    fetches = Fetches({GREENHOUSE_API: greenhouse_job(location={"name": name})})
    assert job_boards.read(GREENHOUSE_LINK, fetches).location == location


def test_a_greenhouse_job_without_a_company_takes_the_boards_name():
    fetches = Fetches(
        {GREENHOUSE_API: greenhouse_job(company_name=""), GREENHOUSE_BOARD_API: b'{"name": "Dunder Mifflin Paper"}'}
    )
    assert job_boards.read(GREENHOUSE_LINK, fetches).company == "Dunder Mifflin Paper"


@pytest.mark.parametrize("board", [PostingError("unreachable", "greenhouse"), b"[]", b'{"name": ""}'])
def test_then_the_board_token_title_cased(board):
    fetches = Fetches({GREENHOUSE_API: greenhouse_job(company_name=None, location=None), GREENHOUSE_BOARD_API: board})
    posting = job_boards.read(GREENHOUSE_LINK, fetches)
    assert (posting.company, posting.location) == ("Dundermifflin", None)


def test_a_greenhouse_job_without_pay_has_no_salary():
    fetches = Fetches({GREENHOUSE_API: greenhouse_job(pay_input_ranges=[])})
    assert job_boards.read(GREENHOUSE_LINK, fetches).salary is None


@pytest.mark.parametrize("job", [b"not json", b"[]", greenhouse_job(title="")])
def test_a_greenhouse_answer_bigfoot_cant_read_is_unreachable(job):
    with pytest.raises(PostingError) as error:
        job_boards.read(GREENHOUSE_LINK, Fetches({GREENHOUSE_API: job}))
    assert (error.value.reason, error.value.board) == ("unreachable", "greenhouse")


@pytest.mark.parametrize(
    ("pay", "text"),
    [
        ({"min_cents": 15000000, "max_cents": 18000000, "currency_type": "CAD"}, "$150k–$180k CAD"),
        ({"min_cents": 9050000, "max_cents": 9050000, "currency_type": "GBP"}, "£90,500 GBP"),
        ({"min_cents": 12000000, "currency_type": "JPY"}, "120k JPY"),
        ({"min_cents": 0, "max_cents": 5000000, "currency_type": "USD"}, "$0–$50k USD"),
        ({"min_cents": None, "max_cents": True, "currency_type": "USD"}, None),
        ({"min_cents": -100, "currency_type": "USD"}, None),
    ],
)
def test_pay_ranges_as_text(pay, text):
    assert job_boards.pay_range(pay) == text


# fetch: no redirects, the timeout, and the size limit


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802 (BaseHTTPRequestHandler's name)
        if self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", "/ok")
            self.end_headers()
        elif self.path == "/ok":
            self.reply(200, b"hello")
        elif self.path == "/missing":
            self.reply(404, b"")
        elif self.path == "/broken":
            self.reply(500, b"")
        elif self.path == "/huge":
            self.reply(200, b"x" * (job_boards.MAX_BYTES + 1))
        elif self.path == "/slow":
            self.send_response(200)
            self.end_headers()
            for _ in range(20):
                self.wfile.write(b"x" * 1024)
                self.wfile.flush()
                time.sleep(0.05)

    def reply(self, code: int, body: bytes) -> None:
        self.send_response(code)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        pass


@pytest.fixture(scope="module")
def server() -> Iterator[str]:
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}"
    httpd.shutdown()
    httpd.server_close()


def test_fetch_reads_a_page(server):
    assert job_boards.fetch(f"{server}/ok", "ashby") == b"hello"


@pytest.mark.parametrize(
    ("path", "reason"),
    [
        # A redirect is never followed: /ok is never read.
        ("/redirect", "not_found"),
        ("/missing", "not_found"),
        ("/broken", "unreachable"),
        ("/huge", "unreachable"),
    ],
)
def test_fetch_follows_no_redirect_and_turns_failures_into_reasons(server, path, reason):
    with pytest.raises(PostingError) as error:
        job_boards.fetch(f"{server}{path}", "greenhouse")
    assert (error.value.reason, error.value.board) == (reason, "greenhouse")


def test_fetch_gives_up_on_a_slow_answer_after_the_whole_timeout(server):
    # Each chunk arrives well within the timeout; the answer as a whole doesn't.
    started = time.monotonic()
    with pytest.raises(PostingError) as error:
        job_boards.fetch(f"{server}/slow", "ashby", timeout=0.3)
    assert error.value.reason == "unreachable"
    assert time.monotonic() - started < 1


def test_fetch_of_a_board_that_wont_answer_is_unreachable():
    # Nothing listens on port 9 (discard) here.
    with pytest.raises(PostingError) as error:
        job_boards.fetch("http://127.0.0.1:9/", "ashby", timeout=1)
    assert error.value.reason == "unreachable"


def test_the_limits():
    assert job_boards.TIMEOUT == 10
    assert job_boards.MAX_BYTES == 2 * 1024 * 1024
