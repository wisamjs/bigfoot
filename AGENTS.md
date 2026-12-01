<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Bigfoot

- **Tickets**: write a Linear `BIG-n` ticket with the `write-ticket` skill, and pick one up, named or next, with the `pick-up-ticket` skill. It covers the work through the open PR, so start without asking. A ticket's work, docs included, ships in its one PR.
- **Review**: `CODING_STANDARDS.md`. Every PR but one changing only `.md` files runs every CI job and waits for the owner's click in CI's `review-gate`, so an agent never merges.
- **Domain language**: `GLOSSARY.md`. Use its terms in code, UI copy, and tickets.
- **Spelling**: Canadian English with the Oxford comma everywhere, tickets included. cspell checks the repo; new words go in `cspell.json`.
- **UI work**: load the `typeui-design-system` skill first. Reuse before you build: look in `src/components/ui/` and `src/components/shared/` first, and extend what's there rather than copying its markup (`CODING_STANDARDS.md`, "Reuse first"). Primitives come from `npx shadcn add <name>`, move into their own folder with a line in `src/components/ui/index.ts` (`CODING_STANDARDS.md`, "Where code goes"), and are restyled with Candy tokens before use, as Button, Dialog, Input, and Select are; dialogs build on `src/components/ui/modal/modal.tsx`, and a dialog that asks before something that can't be undone is a `ConfirmDialog` (`src/components/ui/confirm-dialog/confirm-dialog.tsx`). Buttons, links styled as buttons or text links, and form fields use those components (`<Button asChild>` around a `<Link>`, `variant="link"`, `inline`, or `muted` for a text link), never their classes. A changed component's stories change with it. Before calling a layout done, look at it at 375 px and in dark mode: `npm run capture -- --help`.
- **Verify**: format with `npm run format`, never `npx prettier` with other options. Committing, a merge included, runs `npm run verify` (the pre-commit hook), so commit and merge with a Bash timeout of 10 minutes; when it fails, read only the failing check's log in `.precommit-logs/`, with `grep` or `tail` rather than the whole file. Before a PR, also `npm run smoke`; leave `npm run a11y` to CI, which runs it on every PR that changes the app, unless you are chasing an a11y failure. In a fresh worktree, run `npm run worktree:setup` first, and again after a merge that changes `package.json`. `docs/contributing.md` has what each check covers, the local Postgres, CI failures, test sessions without Google, and "Troubleshooting" for a dev server that disagrees with the tests.
- **Chrome extension**: `extension/` follows the rules above, but Chrome loads it without a build, so it is plain JavaScript styled by `extension/src/styles.css`, not React or the design-system components. Its README's "Develop" has the rules its code depends on.
- **TypeUI MCP installs**: results are too large to read; apply the saved result with `python3 scripts/typeui-apply.py <result-file>`.
