# An application holds a list of interviews, not one round

An application used to hold one Previous round, one Next round, one Next round date, and a seven-value Stage. That could not say that a job seeker had done three interviews, or had two booked. We replaced it with a status (In progress or Done), an outcome (required when Done), and any number of interviews, each with a kind and an optional date. Kinds can repeat, interviews have no title, and their order is by date, undated first.

Whether an interview is completed, and whether an application is Waiting, are derived from the dates and the clock, never stored. That drops "advancing a round": Bigfoot no longer rewrites applications when it reads them, so a read has no side effects and nothing can drift out of date. The cost is that the API works out Waiting on every read, and an undated interview counts as completed, so a job seeker who wants an interview to count as upcoming must give it a date.

The migration keeps what job seekers recorded: a Previous round became an undated interview, a Round-kind Next round became an interview at its date, Scheduled became an Informal Chat keeping its date, and Waiting created nothing.

_Superseded in part by ADR 0005_: an interview's date and time are now required, interviews are ordered by date alone, and the database requires one too (BIG-139).

_Superseded in part by ADR 0007_: interviews have a title, and an interview category in place of a kind.
