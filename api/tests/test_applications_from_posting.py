"""Adding an application from its job posting link (BIG-284). Postings are read from saved fixtures, never the
network: the route's reader is swapped for one that fetches from them."""

import json
from collections.abc import Iterator

import pytest

from app import postings
from app.postings import PostingError
from app.routes.applications import posting_reader
from tests.test_postings import ASHBY_LINK, DOTTED_ASHBY_LINK, GREENHOUSE_API, GREENHOUSE_LINK, Fetches, fixture

PATH = "/applications/from-posting"
PAGES = {
    ASHBY_LINK: fixture("ashby-posting.html"),
    DOTTED_ASHBY_LINK: fixture("ashby-dotted-board.html"),
    GREENHOUSE_API: fixture("greenhouse-job.json"),
}


@pytest.fixture
def boards(client) -> Iterator[dict[str, bytes | PostingError]]:
    """The pages the boards answer with, by URL; a test changes them to make a board fail."""
    pages: dict[str, bytes | PostingError] = dict(PAGES)
    fetches = Fetches(pages)
    client.app.dependency_overrides[posting_reader] = lambda: lambda link: postings.read(link, fetches)
    yield pages
    client.app.dependency_overrides.pop(posting_reader)


def add(client, token, **body):
    return client.post(PATH, json=body, headers=token())


def test_adds_an_ashby_posting_with_its_details(client, token, boards):
    res = add(client, token, posting_url=f"{ASHBY_LINK}/application?utm_source=x", applied_on="2026-11-29")
    assert res.status_code == 201, res.text
    application = res.json()
    assert {key: application[key] for key in ("company", "title", "location", "salary", "posting_url")} == {
        "company": "Dunder Mifflin",
        "title": "Engineering Manager, Enterprise",
        "location": "hybrid",
        "salary": "$160K – $210K",
        "posting_url": ASHBY_LINK,
    }
    assert (application["status"], application["applied_on"]) == ("in_progress", "2026-11-29")
    # It is the job seeker's, like any other.
    assert [a["id"] for a in client.get("/applications", headers=token()).json()] == [application["id"]]
    assert client.get("/applications", headers=token("bob")).json() == []


def test_adds_an_ashby_posting_whose_board_has_a_dot(client, token, boards):
    """BIG-296: a board named for a company's domain, such as `dundermifflin.com`, is read like any other."""
    res = add(client, token, posting_url=DOTTED_ASHBY_LINK)
    assert res.status_code == 201, res.text
    application = res.json()
    assert {key: application[key] for key in ("company", "title", "location", "salary", "posting_url")} == {
        "company": "Dunder Mifflin",
        "title": "Regional Manager, Remote",
        "location": "remote",
        "salary": None,
        "posting_url": DOTTED_ASHBY_LINK,
    }


def test_adds_a_greenhouse_posting_with_its_details(client, token, boards):
    res = add(client, token, posting_url="https://boards.greenhouse.io/dundermifflin/jobs/4012345678")
    assert res.status_code == 201, res.text
    application = res.json()
    assert {key: application[key] for key in ("company", "title", "location", "salary", "posting_url")} == {
        "company": "Dunder Mifflin AI",
        "title": "Assistant to the Regional Manager, Scranton",
        "location": None,
        "salary": "$55k–$65k USD",
        "posting_url": GREENHOUSE_LINK,
    }


def test_a_typed_company_and_title_win_over_the_postings(client, token, boards):
    res = add(client, token, posting_url=ASHBY_LINK, company=" Dunder Mifflin Paper ", title="EM")
    assert res.status_code == 201, res.text
    application = res.json()
    assert (application["company"], application["title"]) == ("Dunder Mifflin Paper", "EM")
    assert (application["location"], application["salary"]) == ("hybrid", "$160K – $210K")


def test_a_typed_company_alone_wins_too(client, token, boards):
    application = add(client, token, posting_url=ASHBY_LINK, company="Dunder Mifflin Paper").json()
    assert (application["company"], application["title"]) == ("Dunder Mifflin Paper", "Engineering Manager, Enterprise")


@pytest.mark.parametrize(
    ("link", "failure", "saved_link"),
    [
        (ASHBY_LINK, PostingError("not_found", "ashby"), ASHBY_LINK),
        (GREENHOUSE_LINK, PostingError("unreachable", "greenhouse"), GREENHOUSE_LINK),
        ("https://www.dundermifflin.com/careers/?gh_jid=1", None, "https://www.dundermifflin.com/careers/?gh_jid=1"),
        ("Dunder Mifflin careers page", None, None),
    ],
)
def test_a_failed_link_with_the_company_and_title_typed_still_adds_it(client, token, boards, link, failure, saved_link):
    if failure:
        boards[ASHBY_LINK] = boards[GREENHOUSE_API] = failure
    res = add(client, token, posting_url=link, company="Dunder Mifflin", title="Clerk", applied_on="2026-11-29")
    assert res.status_code == 201, res.text
    application = res.json()
    assert (application["company"], application["title"], application["posting_url"]) == (
        "Dunder Mifflin",
        "Clerk",
        saved_link,
    )
    assert (application["location"], application["salary"]) == (None, None)


def test_shortlists_a_posting_with_no_applied_date(client, token, boards):
    res = add(client, token, posting_url=ASHBY_LINK, status="shortlisted")
    assert res.status_code == 201, res.text
    application = res.json()
    assert (application["status"], application["applied_on"]) == ("shortlisted", None)
    assert (application["company"], application["location"]) == ("Dunder Mifflin", "hybrid")


def test_a_failed_link_with_the_company_and_title_typed_still_shortlists_it(client, token, boards):
    boards[ASHBY_LINK] = PostingError("not_found", "ashby")
    res = add(client, token, posting_url=ASHBY_LINK, company="Dunder Mifflin", title="Clerk", status="shortlisted")
    assert res.status_code == 201, res.text
    application = res.json()
    assert (application["status"], application["applied_on"], application["company"]) == (
        "shortlisted",
        None,
        "Dunder Mifflin",
    )


@pytest.mark.parametrize(
    ("link", "failure", "code", "problem"),
    [
        (
            f"https://jobs.ashbyhq.com.evil.example/dundermifflin/{'a' * 8}",
            None,
            422,
            {"reason": "unsupported", "board": None},
        ),
        ("http://127.0.0.1:8000/applications", None, 422, {"reason": "unsupported", "board": None}),
        (ASHBY_LINK, fixture("ashby-closed.html"), 422, {"reason": "not_found", "board": "ashby"}),
        (GREENHOUSE_LINK, PostingError("not_found", "greenhouse"), 422, {"reason": "not_found", "board": "greenhouse"}),
        (ASHBY_LINK, PostingError("unreachable", "ashby"), 502, {"reason": "unreachable", "board": "ashby"}),
    ],
)
def test_a_link_that_gives_no_posting_says_why_and_adds_nothing(client, token, boards, link, failure, code, problem):
    if failure:
        boards[ASHBY_LINK] = boards[GREENHOUSE_API] = failure
    # A company alone isn't enough to add it without the posting.
    res = add(client, token, posting_url=link, company="Dunder Mifflin")
    assert res.status_code == code, res.text
    body = res.json()
    assert {key: body[key] for key in ("reason", "board")} == problem
    assert body["detail"]
    assert client.get("/applications", headers=token()).json() == []


def test_a_posting_too_long_to_store_is_cut_to_fit(client, token, boards):
    job = json.loads(fixture("greenhouse-job.json"))
    job.update(company_name="D" * 300, title="T" * 300, pay_input_ranges=[{"min_cents": 1, "currency_type": "X" * 120}])
    boards[GREENHOUSE_API] = json.dumps(job).encode()
    application = add(client, token, posting_url=GREENHOUSE_LINK).json()
    assert (len(application["company"]), len(application["title"]), application["salary"]) == (200, 200, None)


def test_a_posting_bigfoot_cant_store_is_one_it_could_not_read(client, token, boards):
    # A title of only control characters is blank once they're stripped.
    boards[GREENHOUSE_API] = json.dumps({"title": "‮‮", "company_name": "Dunder Mifflin"}).encode()
    res = add(client, token, posting_url=GREENHOUSE_LINK)
    assert (res.status_code, res.json()["reason"]) == (502, "unreachable")


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"posting_url": "   "},
        {"posting_url": "x" * 2_049},
        {"posting_url": ASHBY_LINK, "status": "done"},
        # A Shortlisted application has no applied date (BIG-286).
        {"posting_url": ASHBY_LINK, "status": "shortlisted", "applied_on": "2026-11-29"},
    ],
)
def test_the_body_is_checked(client, token, boards, body):
    assert add(client, token, **body).status_code == 422


def test_needs_a_token(client):
    assert client.post(PATH, json={"posting_url": ASHBY_LINK}).status_code == 401


def test_the_reader_is_the_real_one_unless_swapped():
    assert posting_reader() is postings.read
