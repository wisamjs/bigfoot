-- The API's rate limits (BIG-88, api/app/rate_limits.py): how many requests each caller made in the
-- current minute. In Postgres, not in memory, so every serverless instance of the API counts the
-- same requests.
--
-- One row per limit and caller. `key` is the limit's name and a keyed hash of the caller (a job
-- seeker, an Access token, or an IP address), never the caller itself. A row's count starts again
-- at 1 when a request comes in a later minute, and rows idle for 10 minutes are deleted.
create table rate_limit_counts (
  key text primary key check (char_length(key) <= 100),
  window_start timestamptz not null,
  count integer not null check (count > 0)
);

create index rate_limit_counts_window_start_idx on rate_limit_counts (window_start);

-- Only FastAPI reads this table (docs/adr/0001); RLS with no policies closes it to Supabase's API.
alter table rate_limit_counts enable row level security;
