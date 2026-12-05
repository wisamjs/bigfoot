-- BIG-371 (GLOSSARY.md, source): how the job seeker came to apply. Every application has one, and every
-- existing one, and one marked applied from a posting, is Applied to the posting. The values mirror Source in
-- api/app/domain.py and SOURCES in src/lib/applications.ts.
alter table applications
  add column source text not null default 'posting',
  add constraint applications_source_check check (source in ('posting', 'referral', 'recruiter', 'cold_contact', 'other'));
