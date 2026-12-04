-- ADR 0014: an Interview can be Cancelled. Cancelled is stored beside the date, which is kept,
-- where ADR 0009 worked out an interview that didn't happen from a missing date on a Closed
-- application. Those interviews become Cancelled; their dates are already gone and stay so.
alter table interviews add column cancelled boolean not null default false;

update interviews set cancelled = true
from applications
where applications.id = interviews.application_id and applications.status = 'closed' and interviews.at is null;
