## The Chrome extension

`extension/` is Bigfoot's Chrome extension (BIG-306): it adds the job on the open tab to the job seeker's applications or postings through Bigfoot's API. It is a package of its own inside the Bigfoot repo. What [the root `AGENTS.md`](../AGENTS.md) says about tickets, branches, PRs, `GLOSSARY.md`, Canadian spelling, and cspell holds here too. These override the rest of it for files under `extension/`:

- **No Next.js, React, TypeScript, shadcn, Candy, TypeUI, or Storybook.** It is plain JavaScript (ES modules) that Chrome loads as it is: `manifest.json` points at the files in `src/`, with no build step. Skip the Next.js docs and the UI skills, and `CODING_STANDARDS.md`'s React and design-system rules. A change here needs no story, snapshot, smoke, or a11y run.
- **Its own package.** `package.json` and `package-lock.json` here, not npm workspaces: add a dependency with `npm install --prefix extension`, never in the root. Vitest and jsdom only; anything the extension ships must work without a bundler.
- **Its own checks.** `npm run test:extension` from the root (or `npm test` here). Root ESLint, Prettier, and `tsc` skip this folder; cspell checks its `.js`, `.html`, and `.md`. Keep the existing style: two spaces, single quotes, semicolons. Which checks and deploys a change here runs is `scripts/code-changed.mjs`'s.
- **Where code goes.** `src/application.js` holds what the extension sends Bigfoot, and `src/posting-url.js` the one rule for job posting links, both plain functions with tests. `src/popup.js` and `src/options.js` only draw their page and keep its state, from `src/dom.js`'s helpers; `test/popup.test.js` runs the popup in jsdom with Chrome's and Bigfoot's APIs stubbed.
- **Releases.** The version in `manifest.json` moves on its own, when it ships to the Chrome Web Store; `npm run zip` builds the package from `manifest.json`, `icons/`, and `src/`.

## Rules the code depends on

- `src/extract.js`'s `extractJob` runs inside the page through `chrome.scripting.executeScript({ func })`, which sends only the function's source: it can't use anything defined outside itself. The tests rebuild it from its source to catch that.
- Never run code in a LinkedIn page: its User Agreement bars it. `src/linkedin.js` reads only the tab's address and title (README, "Why LinkedIn gets less").
- No host permission for the job boards: Greenhouse, Ashby, and Gem's public job board APIs allow any origin. A new board that needs one is a decision for the README's "Permissions" too.

## Kept in step with the API

The extension calls `GET`, `POST`, and `PATCH` on `/applications` and `/postings`, and `POST /postings/{id}/apply`, with an access token (`src/api.js`). `test/contract.test.js` checks what it sends and reads against `api/openapi.json`, its token check against `api/app/auth.py`, and its default API against the manifest's host permission, so an API change that would break the extension fails in the same PR.

The board lookups are written twice, in JavaScript here and in Python in `api/app/job_boards.py` (the audit for BIG-306). A fix to one needs the other:

| Here | In `api/app/job_boards.py` | Differs how |
| --- | --- | --- |
| `extract.js`: a page on `*greenhouse.io` or `*ashbyhq.com`, its board name from the address's first part | `parse`: the same hosts, the board from the first part | Python accepts only `boards.`/`job-boards.greenhouse.io` and `jobs.ashbyhq.com`, and an Ashby board with dots (BIG-296). The extension title-cases the board name as the company ("acme.io" is "Acme.io"); Python asks the board for its name. |
| `posting-url.js`'s `canonicalPostingUrl`: a Greenhouse or Ashby link rebuilt from board and job id | `PostingLink.url`: the same | The same links, by design: the duplicate check (`findExisting`) matches a posting added from either. Change both together. |
| `boards.js`: Greenhouse's Job Board API, `boards-api.greenhouse.io/v1/boards/{board}/jobs` | `_read_greenhouse`: the same API, one job, with `pay_transparency` | Same API; the extension lists a board, Python reads one job and its salary. |
| `boards.js`: Ashby's posting API, `api.ashbyhq.com/posting-api/job-board/{board}` | `_read_ashby`: the posting page's `window.__appData` | Different sources for the same board: Python needs the company name and salary, which the posting API lacks. |
| `boards.js`: finding a company's board from its name, and a posting by its title (`boardNames`, `titleScore`) | None | The extension's alone, as are Gem, Lever, and Workday. |

Moving the board lookups behind a Bigfoot API route, so they live only in Python and the browser stops telling the job boards which company the job seeker is looking at, is a follow-up, not part of BIG-306.
