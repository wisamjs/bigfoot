# Bigfoot for Chrome

A Chrome extension that adds the job you're looking at to your [Bigfoot](https://bigfoot.wisamzaghal.com) applications: a LinkedIn job, or a posting on a company's careers page.

Click the Bigfoot button in the toolbar. The extension reads the posting's company and title into a short form and tells you if the application is already in Bigfoot. Answer **Already applied?**: Yes adds it to your applications, applied today (**Add to applications**); No saves it as a posting, a role you mean to apply to (**Save posting**). The extension remembers your last answer.

When the job is already in Bigfoot as an application or a posting (the same posting link, or the same company and title), the popup says so, and **Already applied?** offers three answers, starting on the second:

- **Yes (new application)** adds another application, as above.
- **Yes (update existing application)** overwrites the application there with this page's company, title, and posting link (the company's own, when found). It keeps its status, so a Done one stays Done. The button says **Update application**.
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
- `https://bigfoot-api.vercel.app/*`: call Bigfoot's API. Another API address asks for its own permission when you save it.

## Develop

In `extension/`:

```bash
npm ci
npm test        # every module, the API contract, and the popup in jsdom
npm run zip     # bigfoot-chrome.zip for the Chrome Web Store
```

From the repo root, `npm run test:extension` runs the same tests; the pre-commit hook and CI's `extension` job run them when `extension/` changes.

No build step: `manifest.json` points at the files in `src/`. After a change, press the reload button on the extension's card in `chrome://extensions`.

`src/extract.js` runs inside the page through `chrome.scripting.executeScript({ func })`, which sends the function's source, so it can't use anything defined outside it. The tests rebuild it from its source to catch that.
