# An interview can be Cancelled

Supersedes ADR 0009's paragraph on interviews that didn't happen.

ADR 0009 left an interview that didn't happen undated, and worked out from that that it never took place. Closing an application cleared the dates of the interviews still ahead, and a cancelled interview on an Active application had to be deleted. That rewrote the record: a job seeker who landed the next rounds and then withdrew looked as though they never got there. We decided Cancelled is stored on the interview, beside its date, which is kept. Unscheduled, Scheduled, and Completed are still worked out from the date. A Cancelled interview counts as a round reached, and makes the interview before it Passed. Reopening an application no longer changes its interviews.
