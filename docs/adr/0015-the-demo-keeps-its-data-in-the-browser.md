# The Demo keeps its data in the browser

The Demo (GLOSSARY.md) lets a visitor try every page of Bigfoot without an account, on made-up data. We decided its data lives only in the browser's local storage, under one versioned key, and that the Demo never calls FastAPI, a Server Action, the data export, or Auth.js, and never reads a session. A Demo with a server-side guest account would need sign-ups without Google, a cleanup job for guests who never come back, rate limits for anonymous writes, and a way to keep anyone's guest data from leaking into a real account. None of that is worth it for a try-out, and a Demo that sends nothing has nothing to abuse.

Each signed-in page has a twin under `/demo` that renders the same page component. Two seams make that possible:

- **Changes.** Client components take their Server Actions from a context (`useAppActions`, `src/features/shell/app-mode`), whose default is the real actions. The Demo's provider swaps in its own (`src/features/demo/demo-actions`), which run the same validation, then change the data in local storage (`src/lib/demo-changes.ts`, `src/lib/demo-store.ts`). Where a Server Action redirects, the Demo's goes there too.
- **Reads.** A signed-in route reads the API on the server; its Demo twin reads local storage on the client (`src/features/demo/demo-pages`), working out what the API derives on every read (`completed`, `is_waiting`, `waiting_since`, expiry) in `src/lib/demo-views.ts`. On the server, and until the browser has read its data, each Demo page shows its page's skeleton.

Links follow a base-path context (`src/components/shared/app-link`): under the Demo, a link to a signed-in page gets `/demo` before it, so the pages stay unchanged.

The made-up data is dated from the visitor's local day, and a later visit moves every date forward by the days since it was made, so the Demo always has an interview ahead. Things that need Bigfoot's servers look as if they worked and make nothing real: an access token's secret starts `demo_`, which the API never accepts; a share link opens only in this browser; the data download is built in the browser in the real export's shape; and deleting the account resets the Demo. When local storage is unavailable, the Demo still works for the visit and says changes won't be kept.

Consequences: a new Server Action joins the context's actions and gets a Demo twin, or TypeScript fails; a new signed-in page gets a twin under `/demo` and an entry in `scripts/pages.mjs`; and the Demo test (`e2e/demo.spec.mts`) fails on any request that reaches Bigfoot's servers.
