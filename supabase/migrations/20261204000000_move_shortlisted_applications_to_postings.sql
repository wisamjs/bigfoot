-- BIG-304 (docs/adr/0012): a posting (GLOSSARY.md) is a role a company advertises that the job
-- seeker has saved to apply to. It is its own thing, not a status of an application, and Mark
-- applied turns it into an application with the same id. Every Shortlisted application (BIG-285)
-- becomes a posting with its id, its fields, and its created_at as the day it was saved; then an
-- application is In progress or Done again, and always has an applied date.
create table postings (
  id uuid primary key default gen_random_uuid(),
  job_seeker_id text not null,
  company text not null check (btrim(company) <> '' and char_length(company) <= 200),
  title text not null check (btrim(title) <> '' and char_length(title) <= 200),
  posting_url text check (posting_url ~* '^https?://\S+$' and char_length(posting_url) <= 2048),
  location text check (location in ('in_office', 'remote', 'hybrid')),
  office_days smallint check (office_days between 1 and 4),
  salary text check (char_length(salary) <= 100),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint postings_office_days_only_hybrid check (office_days is null or location = 'hybrid')
);

create index postings_job_seeker_id_idx on postings (job_seeker_id);

alter table postings enable row level security;

insert into postings (id, job_seeker_id, company, title, posting_url, location, office_days, salary, is_sample,
                      created_at, updated_at)
select id, job_seeker_id, company, title, posting_url, location, office_days, salary, is_sample, created_at, updated_at
from applications
where status = 'shortlisted';

-- A Shortlisted application had no interviews or participants (BIG-285), so nothing hangs off these rows.
delete from applications where status = 'shortlisted';

alter table applications
  drop constraint applications_applied_on_matches_status,
  drop constraint applications_status_check,
  add constraint applications_status_check check (status in ('in_progress', 'done')),
  alter column applied_on set not null;
