# Add application opens over the page it was opened from

Amends ADR 0004 for adding an application.

ADR 0004 gave adding an application a page of its own, `/applications/new`, because its form held every detail and a panel over Home was crowded on a phone. Since then the form has shrunk to what names an application, the company and title: the applied date is today, and the location, job posting, and salary are edited on the application page. Two fields don't need a page, and leaving the page you're on to fill them in, then landing on a page you didn't ask for, made adding the slowest thing to do in Bigfoot.

We decided that Add application opens over the current page: a dialog on wide screens, a sheet that slides up on a phone, where it fits within the thumb's reach. It stays the route `/applications/new`, intercepted by a parallel route slot (`src/app/@modal`), so every Add application link keeps working, Back closes it, and the unsaved-changes guard works as it does on a page. Opened directly, the route redirects to the applications list. Once it's added, the job seeker goes to the applications list with the new row marked, and a toast with Open leads to the application page.

Add interview keeps its page: its form holds the date, time, category, participants, and notes.

## Consequences

- Adding an application no longer opens its application page, so the page's "Got an interview lined up?" prompt is gone; the toast's Open takes its place.
- The root layout renders the `@modal` slot and the toasts' `Toaster` on every page.
