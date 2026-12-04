# An interview can be Unscheduled

Supersedes ADR 0005.

ADR 0005 required every interview to have a date and time, because ADR 0002's undated interviews counted as completed and were listed first. But a job seeker often hears they're through to the next round before a date is set, and couldn't record that interview until it was. We decided an interview's date and time are optional together: an interview without them is Unscheduled, shown as "Date TBD". Unlike ADR 0002's undated interviews, an Unscheduled interview is never Completed, since Completed still means "its date is in the past". It is upcoming, and ordered after every Scheduled interview of its application.

A date is still never invented. When an application is closed, the job seeker says whether each Unscheduled interview happened, giving its date if it did; one that didn't stays undated, and on a Closed application is worked out, never stored, as never having taken place, so Reopening an application makes it Unscheduled again. ADR 0014 supersedes this paragraph: an interview that didn't happen is now Cancelled, stored, and keeps its date.

`interviews.at` is nullable again. The API keeps `at` a required key when creating an interview, with `null` meaning Unscheduled, so a script that leaves it out still gets an error rather than an Unscheduled interview.
