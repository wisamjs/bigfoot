---
name: write-ticket
description: "Write a Linear BIG ticket: check for duplicates, read origin/main, write a plain-language Why and What changes with checkable acceptance criteria, then report the assumptions made. Use when asked to create, write, or file a BIG ticket."
---

Each step ends when its **done** line holds. Tickets live in Linear team `BIG`; use the Linear MCP tools with `team: "BIG"`. Writing a ticket is not a go-ahead to pick it up.

1. **Check for duplicates.** `list_issues` with `team: "BIG"`, a `query` for the work's key terms, and `fields: ["id","title","status","project","labels"]` (full descriptions are large). `get_issue` the close matches. When one already covers the work, stop and name it to the user instead of filing a second.

   **Done:** no open ticket covers this work, and you hold the related tickets to link.

2. **Read `origin/main`.** `git fetch origin`, then read the code the ticket touches, `GLOSSARY.md`, and `docs/guidelines/` with `git show origin/main:<path>` and `git ls-tree origin/main`. The current worktree often belongs to an older ticket and lags main. Check any claim about a third-party service (Google, Vercel, Supabase) against its docs before writing it down. Copy the labels, project, and milestone from the nearest related ticket. Add a project only for a large body of work; a few tickets stay project-less.

   **Done:** every file, term, and behaviour the ticket names exists on `origin/main` as named, and you know its labels and project.

3. **Write it.** Use the glossary's terms, Canadian English, and the Oxford comma. In this order:
   - **Why**: the problem in plain language, for someone who has not read the code.
   - **What changes**: the change as the job seeker or developer sees it.
   - **Acceptance criteria**: one checkbox per decision, each checkable by looking at the PR or the running app. Write criteria one PR can meet in full; a step only the owner can do by hand is named as a manual step.
   - A **UI ticket** gets criteria at 375 px and 320 px, in light and dark mode (`npm run capture -- <page> --width 375`). A placement that doesn't fit a phone moves or shrinks; the ticket says where.
   - When a glossary term, rule, or ADR changes, its full new text goes in the ticket ("Glossary entry to add"), and the ticket's PR ships it. `main` stays as it is until then.
   - File paths and implementation hints go last, in a collapsed section: `+++ Agent notes` on its own line, the notes, then `+++` on its own line.

   **Done:** every decision the owner made is a checkable criterion, and nothing outside *Agent notes* needs the code to understand.

4. **Scope.**
   - A change the owner scopes as "all" or "everywhere" covers UI, code, tests, scripts, `GLOSSARY.md`, docs, and merged ADRs alike. Make it mechanical: the last criterion is a `git grep -i <term>` that finds nothing (or only a named redirect), and a retired term goes into `cspell.json`'s `flagWords`. Ask the owner only about a redirect for an old URL, since dropping one breaks bookmarks.
   - A change the owner scopes by a shared component ("they use the same component", "wherever X shows") covers every place that uses it. Find them with `git grep -l <Component> -- src` on `origin/main`. Each place becomes a criterion, or a question to the owner before you file. "Out of scope" lists only places the owner excluded.

   **Done:** an "everywhere" change lists no exceptions beyond a redirect the owner approved, and a change scoped by a shared component has a criterion for every file `git grep -l <Component> -- src` finds, bar those the owner excluded.

5. **File and report.** `save_issue` with the team, title, description, labels, and project, plus `relatedTo` and `blockedBy` for the tickets from step 1. Linear rewrites `_x_` as `*x*` when it saves, so take any later `patch` anchors from the saved text. When the save fails on Linear's free issue limit, tell the owner rather than deleting or archiving tickets. Reply with the ticket link and a short list of the assumptions you made, so the owner can correct them in one message.

   **Done:** the ticket exists with its relations, and the owner has its link and your assumptions.
