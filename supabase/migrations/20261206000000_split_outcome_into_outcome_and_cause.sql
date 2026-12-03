-- BIG-363 (GLOSSARY.md, outcome and cause): a Closed application's outcome is what the job seeker
-- got, Offer or No offer, and its optional cause says why it closed. Offer stays Offer; every
-- other old outcome becomes No offer with that outcome as its cause. The causes mirror Cause in
-- api/app/domain.py and CAUSES in src/lib/applications.ts.
alter table applications
  drop constraint applications_outcome_check,
  add column cause text;

update applications set cause = outcome, outcome = 'no_offer' where outcome <> 'offer';

alter table applications
  add constraint applications_outcome_check check (outcome in ('offer', 'no_offer')),
  add constraint applications_cause_check check (cause in (
    'rejected', 'position_filled', 'no_open_position', 'no_response',
    'withdrawn', 'accepted', 'declined_offer', 'not_the_right_fit'
  )),
  add constraint applications_cause_only_when_closed check (cause is null or status = 'closed'),
  add constraint applications_cause_matches_outcome check (
    cause is null
    or (outcome = 'offer') = (cause in ('accepted', 'declined_offer'))
  );
