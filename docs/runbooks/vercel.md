# Vercel deployments

Only `main` deploys on its own: a merge to `main` deploys both projects to Production at `https://bigfoot.wisamzaghal.com`. Pushing any other branch, or opening or updating a PR, creates no deployment, unless the PR has the `preview` label (see "Previews: the `preview` label").

## Why Git previews are off

The Hobby plan allows 100 deployments per rolling 24 hours (error code `api-deployments-free-per-day`). Every deployment counts: Preview, Production, CLI, and redeploys from Vercel's site. Each push to a PR branch made a Preview deployment, so stacked PRs and parallel branches used the quota up, and then Production could not deploy either. CI (the steps of `npm run verify`, smoke, a11y) already verifies each PR.

## How it works

`vercel.json` and `api/vercel.json` (the API project, root directory `api`) both set `git.deploymentEnabled`:

```json
"git": { "deploymentEnabled": { "**": false, "main": true } }
```

`**` matches every branch name, including ones with a `/` such as `wisamzaghal/big-141-…`. `main` matches both rules, and Vercel deploys a branch when any matching rule is `true`.

This is not an Ignored Build Step (`ignoreCommand`). Vercel counts builds an Ignored Build Step cancels as full deployments, so they would still use the quota. The `preview` label deploys with the Vercel CLI, which `git.deploymentEnabled` doesn't affect. [`scripts/preview.test.ts`](../../scripts/preview.test.ts) checks both files.

## Commits that change only the Chrome extension

The Chrome extension (`extension/`) ships through the Chrome Web Store, not Vercel. A push to `main` whose changes are all under `extension/` builds neither project: `vercel.json`, and `api/vercel.json` for the API project (root directory `api`), set an Ignored Build Step:

```json
"ignoreCommand": "git diff --quiet HEAD^ HEAD -- ':(top)' ':(top,exclude)extension'"
```

It exits 0, which skips the build, when nothing outside `extension/` changed since the commit before. A commit with no parent in Vercel's clone fails the command, so it builds. Each skipped build still counts toward the quota above, but it runs no build and deploys nothing. [`tests/config/vercel-ignore.test.ts`](../../tests/config/vercel-ignore.test.ts) runs the command against a scratch repo.

Nothing in CI or branch protection waits for Vercel: the required checks are `ci-passed` and `pr-naming`.

## Previews: the `preview` label

Add the `preview` label to a PR to get a full Preview of its head commit: the app and the API built from it, the app calling that API, Google sign-in, and data of its own. `.github/workflows/preview.yml` deploys with the Vercel CLI, and [`scripts/preview.mjs`](../../scripts/preview.mjs) decides what each PR event asks for.

| Event on the PR | What happens |
| --- | --- |
| `preview` added | Deploys the head commit, without a new push |
| A push, or reopening, while the label is on | Deploys again. A newer push cancels a deploy for the same PR still running |
| `preview` removed, or the PR closed or merged | Deletes the PR's data. The last deployments stay up but can no longer read or write anything |
| Anything on a PR without the label | Nothing: no deployment, no job beyond a skipped one |

One comment on the PR names the latest Preview URL, the commit it was built from, and its API, and each run edits it rather than adding another. When a deploy fails, the comment says so and links to the run. A PR that changes no app code (only `.md` files or `extension/`) deploys nothing, and the comment says so. PRs from forks never deploy: their runs get no secrets. A failed Preview never blocks a PR: the required checks are still `ci-passed` and `pr-naming`.

**Cost:** each labelled push makes two deployments against the 100 a day, the API and the app. Re-pointing the sign-in alias (below) is not a deployment. **To stop**, remove the label.

### How a deploy runs

1. Applies the PR's migrations to its own schema, `preview_pr_<PR number>`, in the dev database (`npm run db:status -- --schema preview_pr_<n> --apply`). A migration the PR adds is in place before its API goes live, as on Production. See `docs/runbooks/database.md`, "Preview data".
2. Deploys `bigfoot-api` from the repo root, with `DATABASE_URL` (the dev database), `DB_SCHEMA=preview_pr_<n>`, and the Preview `API_SECRET` passed as `--env`.
3. Deploys the app with `API_URL` set to that API's deployment URL, the Preview `API_SECRET`, `AUTH_SECRET`, and Google client, and `AUTH_REDIRECT_PROXY_URL`.
4. Points `bigfoot-preview-auth.vercel.app` at the new app deployment, and updates the comment.

Every value comes from a GitHub secret through `--env`, so neither project's Preview environment in Vercel needs any variables. Production's `AUTH_SECRET`, Google client, `API_SECRET`, and database URLs are never used.

### Sign-in on a Preview

Google allows no wildcard redirect URIs, and every Preview has its own URL. Auth.js's redirect proxy solves this: each Preview sends Google `https://bigfoot-preview-auth.vercel.app/api/auth/callback/google` as its redirect URI, and the deployment at that address passes the callback on to the Preview that started the sign-in. It can do this because every Preview shares one `AUTH_SECRET`, which encrypts the address to return to. The proxy is just the newest Preview, so it needs no deployment of its own. The address stays up even after that Preview's PR closes, since closing deletes only data.

The Google client is the dev one (the Google Cloud project local development uses), never Production's. Basic-scope sign-in works for any Google account, even while the client is in Testing mode.

If `bigfoot-preview-auth.vercel.app` is ever taken, change it in `.github/workflows/preview.yml` and `scripts/preview.mjs` (`AUTH_PROXY_HOST`), and update the client's redirect URI.

### Deployment Protection

Vercel Authentication on Previews (the default) shows Vercel's sign-in before a Preview page, including on the sign-in proxy. Signed in to Vercel as the owner, you go straight through. To share a Preview with someone without a Vercel account, use the Vercel toolbar's Share button on that deployment.

The app's server calls the API's Preview URL directly, so `bigfoot-api` must not have Vercel Authentication on Previews (Settings → Deployment Protection). The API needs no Vercel login: like Production's, every route but health and a share link's passcode check needs a token signed with `API_SECRET`.

### Setting it up (once)

1. **GitHub secrets** (repo → Settings → Secrets and variables → Actions):

   | Secret | Value |
   | --- | --- |
   | `VERCEL_TOKEN` | A token from Vercel → Account Settings → Tokens, scoped to the team that owns both projects |
   | `VERCEL_ORG_ID` | Vercel → team Settings → General → Team ID |
   | `VERCEL_PROJECT_ID_APP` | Vercel → `bigfoot` → Settings → General → Project ID |
   | `VERCEL_PROJECT_ID_API` | Vercel → `bigfoot-api` → Settings → General → Project ID |
   | `PREVIEW_AUTH_SECRET` | `openssl rand -base64 33`, used nowhere else |
   | `PREVIEW_API_SECRET` | `openssl rand -base64 33`, used nowhere else |
   | `PREVIEW_AUTH_GOOGLE_ID`, `PREVIEW_AUTH_GOOGLE_SECRET` | The dev Google OAuth client, the one in `.env.local` |
   | `DATABASE_URL` | Already set for `migrations-applied`: the dev database's **session pooler** (port 5432). The API sets its schema once per connection, which the transaction pooler doesn't keep |

2. **Google:** on the dev OAuth client (Google Cloud → APIs & Services → Credentials), add the authorized redirect URI `https://bigfoot-preview-auth.vercel.app/api/auth/callback/google`.
3. **Vercel:** on `bigfoot-api`, turn Vercel Authentication off for Previews (see "Deployment Protection").
4. **Label:** `gh label create preview --description "Deploys a full Vercel Preview on each push (docs/runbooks/vercel.md)" --color 1D76DB`.

### Running smoke against a Preview

```sh
SMOKE_URL=<Preview URL> API_URL=<its API URL> AUTH_SECRET=<PREVIEW_AUTH_SECRET> API_SECRET=<PREVIEW_API_SECRET> npm run smoke
```

Vercel Authentication on the app's Previews turns smoke away, so run this with a Protection Bypass for Automation, or while protection is off.

### Or turn Git previews back on

Upgrading the Vercel plan to Pro lifts the limit; then deleting the `git` blocks from `vercel.json` and `api/vercel.json` previews every branch again, though without the label's own data and sign-in.
