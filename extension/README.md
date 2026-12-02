# Bigfoot for Chrome

A Chrome extension that adds the job you're looking at to your [Bigfoot](https://bigfoot.wisamzaghal.com) applications: a LinkedIn job, or a posting on a company's careers page.

Click the Bigfoot button in the toolbar. The extension reads the posting's company and title into a short form and tells you if the application is already in Bigfoot. Answer **Already applied?**: Yes adds it to your applications, applied today (**Add to applications**); No saves it as a posting, a role you mean to apply to (**Save posting**). The extension remembers your last answer.

When the job is already in Bigfoot as an application or a posting (the same posting link, or the same company and title), the popup says so, and **Already applied?** offers three answers, starting on the second:

- **Yes (new application)** adds another application, as above.
- **Yes (update existing application)** overwrites the application there with this page's company, title, and posting link (the company's own, when found). It keeps its status, so a Closed one stays Closed. The button says **Update application**.
- **Yes (mark the posting applied)**, in its place when the job is a posting, does the same to the posting, then marks it applied today, which makes it an application. The button says **Mark applied**.
- **No** saves another posting, as above.

The page's address is saved as the posting link, which is how the extension knows next time that the job is already in Bigfoot. Add the location and salary on its page in Bigfoot.

## Set up

1. Sign in to Bigfoot, open the **Account** page, and create an **access token**. Copy it straight away: Bigfoot shows it once.
2. Open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked**, and pick the `extension/` folder of the Bigfoot repo.
3. Click the extension's ⚙, paste the token, and press **Save and test**.

The token stays in this browser (`chrome.storage.local`) and is sent only to Bigfoot's API. It can read and change your applications, postings, and interviews, though not your account or tokens; revoke it on the Account page when you're done with it.

For a local Bigfoot, set the API address to `http://localhost:8000` and the Bigfoot address to `http://localhost:3300` under **Advanced**.

## What it reads

| Page | How |
| --- | --- |
| LinkedIn | Only the tab's address and title, never the page: see below. A job's own page gives the title and company; the job pane of search and collections gives neither. The job posting is the company's own posting when one is found (below), or else `https://www.linkedin.com/jobs/view/<id>/`. |
| Careers pages with a JSON-LD `JobPosting` (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, and most others) | `title` and `hiringOrganization`. |
| Greenhouse, Lever, Ashby, Gem, and Workday without JSON-LD | Their page layouts, and the company from the address. |
| Anything else | "Title at Company" or "Title - Company" from Open Graph or the page title. |

### Why LinkedIn gets less

LinkedIn's User Agreement (section 8.2) bars browser plugins and add-ons that scrape or copy data from its pages. So the extension never runs code in a LinkedIn page. It uses what Chrome already tells it about the tab you clicked on: the address and the title ("Staff Engineer | Acme Corp | LinkedIn"). In search results the tab's title doesn't name the job, so the popup asks you to open the job on its own page first. `src/linkedin.js` holds this; `src/extract.js` is for every other site.

Every field can be edited before adding.

### The company's own posting

A LinkedIn job's link stops working when the post closes, so for a LinkedIn job the extension looks for the same job on the company's own Greenhouse, Ashby, or Gem board. All three publish every company's open jobs through public APIs for other sites to list them. The extension guesses the board's name from the company ("Grafana Labs" → `grafanalabs`, `grafana-labs`, `grafana`) and matches the title, ignoring punctuation and spelling out abbreviations like "Sr.":

- **One posting with that title:** it's used, and the popup says "✓ Found on Greenhouse" with a link to check it and **Not this one** to keep LinkedIn's link.
- **The same title in several locations, or only close titles:** the popup asks "Which posting is it?", one click, with "None of these" picked to start.
- **Nothing close, or the company uses another system** (Workday, Lever, its own site): LinkedIn's link is kept, and the popup says nothing.

If you type or change the company or title, it looks again. This tells Greenhouse, Ashby, and Gem, from your IP address, which company you're looking at; nothing else is sent. `src/boards.js` holds this.

## Permissions

- `activeTab` and `scripting`: read the posting on the tab you clicked the button on, only then. On LinkedIn, only the tab's address and title.
- `storage`: keep the token and addresses.
- None for Greenhouse, Ashby, and Gem: their job board APIs answer any site.
- `https://bigfoot-api.vercel.app/*`: call Bigfoot's API.
- Optional, `http://localhost/*` and `http://127.0.0.1/*`: call a local Bigfoot API, for development. Chrome asks for it when you save a local API address. Settings refuse any other API address, so the extension reaches no other site.

## Develop

The extension is part of the Bigfoot repo and uses its tooling: from the repo root,

```bash
npm run test:extension   # its tests, beside the code in src/: every module, the API contract, and the popup in happy-dom
npm run zip:extension    # bigfoot-chrome.zip for the Chrome Web Store, without the tests
```

`npm test`, ESLint, Prettier, and cspell cover it too, and the pre-commit hook and CI's `extension` job run them when `extension/` changes.

It differs from the app in one way: Chrome loads `manifest.json` and the files in `src/` as they are, with no build step. So the code is plain JavaScript modules with relative imports, not TypeScript, React, or `@/` paths, and `src/styles.css` writes out the Candy design tokens and the look of the app's Button, Input, ToggleGroup, and Alert instead of importing them; `src/app/globals.test.ts`, which `npm run test:extension` runs too, fails when its tokens drift from `src/app/globals.css`. After a change, press the reload button on the extension's card in `chrome://extensions`. `bash scripts/app-icons.sh` makes the icons from the mascot art, with the app's.

### Rules the code depends on

- `src/extract.js`'s `extractJob` runs inside the page through `chrome.scripting.executeScript({ func })`, which sends only the function's source: it can't use anything defined outside itself. The tests rebuild it from its source to catch that.
- Never run code in a LinkedIn page ("Why LinkedIn gets less", above): `src/linkedin.js` reads only the tab's address and title.
- No host permission for the job boards. A new board that needs one changes "Permissions", above.
- `src/contract.test.js` checks what the extension sends and reads against `api/openapi.json`, its token check against `api/app/auth.py`, and its default API against the manifest's host permission, so an API change that would break the extension fails in the same PR.

### Kept in step with `api/app/job_boards.py`

The board lookups are written twice, here and in the API's Python. A fix to one needs the other:

| Here | In `api/app/job_boards.py` | Differs how |
| --- | --- | --- |
| `extract.js`: a page on `*greenhouse.io` or `*ashbyhq.com`, its board name from the address's first part | `parse`: the same hosts, the board from the first part | Python accepts only `boards.`/`job-boards.greenhouse.io` and `jobs.ashbyhq.com`, and an Ashby board with dots (BIG-296). The extension title-cases the board name as the company; Python asks the board for its name. |
| `posting-url.js`'s `canonicalPostingUrl`: a Greenhouse or Ashby link rebuilt from board and job id | `PostingLink.url`: the same | The same links, by design: the duplicate check (`findExisting`) matches a posting added from either. Change both together. |
| `boards.js`: Greenhouse's Job Board API | `_read_greenhouse`: the same API, one job, with its salary | The extension lists a board; Python reads one job. |
| `boards.js`: Ashby's posting API | `_read_ashby`: the posting page's `window.__appData` | Python needs the company name and salary, which the posting API lacks. |
| `boards.js`: finding a company's board from its name, and a posting by its title | None | The extension's alone, as are Gem, Lever, and Workday. |
