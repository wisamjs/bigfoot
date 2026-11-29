# Vercel Firewall

Every per-IP limit lives in the Vercel Firewall (BIG-19), at the edge, where the caller's real address is known. The API's own limits (BIG-88) count per job seeker and per access token. A request with a missing or bad token reaches the API without a job seeker to count, and a share link's API calls come from the Next.js server, so neither can be limited there.

Firewall rules are project settings, not code. They live in Vercel, not in this repo. This page is the record of what is set and why. Change a rule here and in Vercel together.

## Limits on the Hobby plan

Each project gets 3 custom rules, and 1 of them can be a rate limit. A rate limit counts by IP address in a fixed window of 10 seconds to 10 minutes. Counters are kept per region. Both projects deploy only to `iad1` (`vercel.json`), so a limit holds as set.

## The rules

### `bigfoot` (the web app)

| Rule | Matches | Action |
| --- | --- | --- |
| Rate limit per IP | `POST` (Server Actions, including the passcode form and the Google button), or a path starting `/api` (Auth.js and the Sentry tunnel), or a path starting `/journey` (a share link's pages) | Over 60 requests a minute from one IP address: `429` |
| Challenge sign-in | Path `/sign-in` or `/sign-up` | Challenge: a browser passes an invisible check; a script is turned away |

Over the limit, the passcode form says "Too many tries from this network. Wait a minute and try again." instead of opening the error page (`src/features/journey/passcode-form/passcode-form.tsx`).

### `bigfoot-api` (FastAPI)

| Rule | Matches | Action |
| --- | --- | --- |
| Rate limit per IP | Every path except `/health`, without the web app's key | Over 60 requests a minute from one IP address: `429` |

This counts requests with a missing or bad token too. `/health` is left out for the uptime monitor.

The web app's server calls the API from a few Vercel addresses, for every job seeker and viewer at once, so a limit per IP address would count them all together. Those calls carry `API_FIREWALL_KEY` in an `x-bigfoot-firewall-key` header (`src/lib/api.ts`), and the rule skips them. The web app's own rule and the API's limits per job seeker still count them. The key is only a secret here and in the `bigfoot` project's environment variables.

## Set them up

First give the web app its key, or the API's rule throttles every job seeker together:

1. Make a key: `openssl rand -hex 24`.
2. Add it as `API_FIREWALL_KEY` to the `bigfoot` project's Production environment variables, and redeploy `main`.

Then run each command below from the repo root, with `<key>` replaced. Each one only stages a draft. Nothing changes until you publish.

```sh
vercel firewall rules add "Rate limit per IP" --project bigfoot \
  --condition '{"type":"method","op":"eq","value":"POST"}' --or \
  --condition '{"type":"path","op":"pre","value":"/api"}' --or \
  --condition '{"type":"path","op":"pre","value":"/journey"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 60 \
  --rate-limit-keys ip --rate-limit-action rate_limit --yes

vercel firewall rules add "Challenge sign-in" --project bigfoot \
  --condition '{"type":"path","op":"inc","value":["/sign-in","/sign-up"]}' \
  --action challenge --yes

vercel firewall rules add "Rate limit per IP" --project bigfoot-api \
  --condition '{"type":"path","op":"eq","neg":true,"value":"/health"}' \
  --condition '{"type":"header","key":"x-bigfoot-firewall-key","op":"eq","neg":true,"value":"<key>"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 60 \
  --rate-limit-keys ip --rate-limit-action rate_limit --yes
```

Check each project's draft with `vercel firewall diff --project <name>`, then publish it: `vercel firewall publish --project <name> --confirm-name <name>`.

To try a rule before it blocks anyone, stage it with `--rate-limit-action log` (or `--action log`). Then watch `vercel firewall traffic list --project <name> --dimension rule --since 24h` for a day, and switch it with `vercel firewall rules update`.

## Attack Mode

Attack Mode shows every visitor a challenge before the page. Verified bots and search crawlers get through. It's free on every plan, and it stops scripts, including your own: Access-token scripts and the uptime monitor fail while it's on.

Turn it on when either is true:

- Vercel's Firewall page (Overview) shows a spike of traffic the rules above don't stop.
- Sentry or the usage page shows a flood of requests from many addresses.

1. Look at what's happening: `vercel firewall traffic list --project bigfoot --since 1h` (and `--project bigfoot-api`). Note the top IP addresses, paths, and countries.
2. If one or a few addresses send it, block them instead: `vercel firewall ip-blocks block <ip> --project <name> --notes "<why>" --yes`, then publish.
3. Otherwise, turn Attack Mode on for the project under attack. Run it yourself, since it asks you to confirm: `vercel firewall attack-mode enable --project <name> --duration 1h`. Vercel's site has the same switch, on the project's Firewall page.
4. Watch the traffic. When it's back to normal, turn it off: `vercel firewall attack-mode disable --project <name>`. Otherwise it ends at the duration you chose.
5. Write what happened as a comment on a new BIG ticket, with any rule worth keeping.
