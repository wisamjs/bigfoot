-- BIG-362 (GLOSSARY.md, status): In progress becomes Active and Done becomes Closed, since a
-- Closed application can be reopened, and the done date becomes the closed date. Every application
-- keeps its status, outcome, date, and note; only the names change.
alter table applications
  drop constraint applications_status_check,
  drop constraint applications_outcome_matches_status,
  drop constraint applications_done_on_only_when_done,
  drop constraint applications_outcome_note_only_when_done,
  drop constraint applications_done_on_not_before_applied;

update applications set status = case status when 'in_progress' then 'active' else 'closed' end;

alter table applications rename column done_on to closed_on;

alter table applications
  alter column status set default 'active',
  add constraint applications_status_check check (status in ('active', 'closed')),
  add constraint applications_outcome_matches_status check ((status = 'closed') = (outcome is not null)),
  add constraint applications_closed_on_only_when_closed check (closed_on is null or status = 'closed'),
  add constraint applications_outcome_note_only_when_closed check (outcome_note is null or status = 'closed'),
  add constraint applications_closed_on_not_before_applied check (closed_on >= applied_on);
