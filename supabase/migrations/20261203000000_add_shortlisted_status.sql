-- BIG-285: an application can be Shortlisted (GLOSSARY.md, status): a role the job seeker means to
-- apply to. It has no applied date until Mark applied makes it In progress, so `applied_on` is
-- nullable, and null exactly while the status is shortlisted. Existing rows are all applied, so
-- they keep their dates.
alter table applications
  drop constraint applications_status_check,
  add constraint applications_status_check check (status in ('shortlisted', 'in_progress', 'done')),
  alter column applied_on drop not null,
  add constraint applications_applied_on_matches_status check ((status = 'shortlisted') = (applied_on is null));
