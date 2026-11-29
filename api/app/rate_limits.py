"""The API's rate limits (BIG-88): how many requests a caller can make a minute. Every limit is set
here, and the OpenAPI description lists them from LIMITS.

A job seeker's requests count against their own limits, for reads and writes separately. A request
with an Access token also counts against that token's limits, which are lower, so one script can't
spend its job seeker's whole budget, and several can't add up to more than it. The routes a Viewer
uses count per IP address instead, since no job seeker signs them. `/health` isn't limited.

Counts live in Postgres (rate_limit_counts), so every serverless instance shares them. Callers are
stored only as a keyed hash: never a job seeker id, a token, or an IP address.
"""

import hashlib
import hmac
from dataclasses import dataclass

from fastapi import HTTPException, Request, status


@dataclass(frozen=True)
class Limit:
    name: str
    per_minute: int
    applies_to: str


JOB_SEEKER_READS = Limit("job_seeker_reads", 600, "Reads (`GET`) by one job seeker, with any of their tokens")
JOB_SEEKER_WRITES = Limit("job_seeker_writes", 120, "Writes (any other method) by one job seeker")
ACCESS_TOKEN_READS = Limit("access_token_reads", 300, "Reads by one Access token")
ACCESS_TOKEN_WRITES = Limit("access_token_writes", 60, "Writes by one Access token")
IP_REQUESTS = Limit("ip_requests", 120, "Requests to a Share link's routes (the Journey tag) from one IP address")
LIMITS = (JOB_SEEKER_READS, JOB_SEEKER_WRITES, ACCESS_TOKEN_READS, ACCESS_TOKEN_WRITES, IP_REQUESTS)

READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

# The Next.js server calls a Share link's routes for the Viewer, so the API sees the server's address,
# not the Viewer's. Next.js sends the Viewer's address in this header, with an HMAC of it under
# API_SECRET, so a caller who doesn't know the secret can't claim another address.
VIEWER_IP_HEADER = "x-bigfoot-viewer-ip"
VIEWER_IP_SIGNATURE_HEADER = "x-bigfoot-viewer-ip-signature"

TOO_MANY = "Too many requests. Try again in {seconds} seconds."

# One statement counts the request against every limit it falls under, in the minute it came in, and
# deletes other callers' rows idle for 10 minutes. A caller's own rows are left to the upsert:
# deleting and updating one row in one statement isn't allowed.
COUNT = """
with swept as (
    delete from rate_limit_counts where window_start < now() - interval '10 minutes' and key <> all(%(keys)s)
)
insert into rate_limit_counts as c (key, window_start, count)
select key, date_bin('1 minute', now(), timestamptz 'epoch'), 1 from unnest(%(keys)s::text[]) as key
on conflict (key) do update set
    count = case when c.window_start = excluded.window_start then c.count + 1 else 1 end,
    window_start = excluded.window_start
returning key, count,
    greatest(1, ceil(extract(epoch from c.window_start + interval '1 minute' - now())))::int as retry_after
"""


def is_read(method: str) -> bool:
    return method.upper() in READ_METHODS


def caller_hash(secret: str, caller: str) -> str:
    """How rate_limit_counts names a caller: an HMAC-SHA256 under API_SECRET, so the table can't be
    matched back to a job seeker or an IP address without the secret."""
    return hmac.new(secret.encode(), f"rate-limit:{caller}".encode(), hashlib.sha256).hexdigest()


def viewer_ip_signature(secret: str, ip: str) -> str:
    """What Next.js sends in VIEWER_IP_SIGNATURE_HEADER for a Viewer's IP address."""
    return hmac.new(secret.encode(), f"viewer-ip:{ip}".encode(), hashlib.sha256).hexdigest()


def client_ip(request: Request) -> str:
    """The IP address a request counts against: the Viewer's, when Next.js signed it; otherwise the
    caller's own. On Vercel that is `x-forwarded-for`, which Vercel sets itself and a caller can't."""
    settings = request.app.state.settings
    forwarded = request.headers.get(VIEWER_IP_HEADER, "")
    signature = request.headers.get(VIEWER_IP_SIGNATURE_HEADER, "")
    if forwarded and hmac.compare_digest(signature, viewer_ip_signature(settings.api_secret, forwarded)):
        return forwarded
    if settings.on_vercel and request.headers.get("x-forwarded-for"):
        return request.headers["x-forwarded-for"].split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def count(request: Request, callers: list[tuple[Limit, str]]) -> None:
    """Counts this request against each (limit, caller), and refuses it with 429 when any is over."""
    secret = request.app.state.settings.api_secret
    limits = {f"{limit.name}:{caller_hash(secret, caller)}": limit for limit, caller in callers}
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(COUNT, {"keys": list(limits)}).fetchall()
    over = [row for row in rows if row["count"] > limits[row["key"]].per_minute]
    if over:
        seconds = max(row["retry_after"] for row in over)
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, TOO_MANY.format(seconds=seconds), headers={"Retry-After": str(seconds)}
        )


def count_job_seeker(request: Request, job_seeker: str, access_token_id: str | None = None) -> None:
    """A job seeker's request, and their Access token's when one made it."""
    read = is_read(request.method)
    callers = [(JOB_SEEKER_READS if read else JOB_SEEKER_WRITES, job_seeker)]
    if access_token_id is not None:
        callers.append((ACCESS_TOKEN_READS if read else ACCESS_TOKEN_WRITES, access_token_id))
    count(request, callers)


def per_ip(request: Request) -> None:
    """A route dependency: counts the request against its IP address."""
    count(request, [(IP_REQUESTS, client_ip(request))])


def description() -> str:
    """The rate limits as the OpenAPI description lists them."""
    rows = "\n".join(f"| {limit.applies_to} | {limit.per_minute} |" for limit in LIMITS)
    return (
        "## Rate limits\n\n"
        "Requests are counted per calendar minute. A request over any limit gets `429 Too Many Requests`, with "
        "`Retry-After` saying how many seconds are left in the minute. A request with an Access token counts "
        "against both the token's limit and its job seeker's. `/health` isn't limited.\n\n"
        "| Requests | A minute |\n|---|---|\n"
        f"{rows}\n"
    )
