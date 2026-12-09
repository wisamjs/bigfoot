# Bigfoot

A job search tracker. Job hunting is chasing Bigfoot: Bigfoot keeps every application in one place until you find yours, so nothing lives in a spreadsheet or a forgotten email thread.

![Bigfoot landing page](docs/screenshots/landing.png)

## Status

Bigfoot is an early proof of concept, built as a side project. Sign in with Google, add the roles you've applied to, log their interviews, and follow them on Home, which opens on your next interview and the few after it. The **interviews** page has every interview beside a calendar, and the **applications** page a table ordered by what each one is waiting on.

![Bigfoot home](docs/screenshots/home.png)

## Use the API from a terminal

A script can read and change your applications and interviews without a browser, for example a cron job that adds an interview when one appears in your calendar.

1. Sign in, open the **Account** page and create an **access token**. Copy the secret straight away: Bigfoot shows it once.
2. Send it as a bearer token:

   ```bash
   export BIGFOOT_TOKEN="bigfoot_…"
   export BIGFOOT_API="https://bigfoot-api.vercel.app"

   # List your Applications, each with its Interviews
   curl -H "Authorization: Bearer $BIGFOOT_TOKEN" "$BIGFOOT_API/applications"

   # Add an Application
   curl -X POST "$BIGFOOT_API/applications" \
     -H "Authorization: Bearer $BIGFOOT_TOKEN" -H "Content-Type: application/json" \
     -d '{"company": "Northwind Robotics", "title": "Frontend Engineer"}'

   # Add an Interview to it, using the "id" from the response above
   curl -X POST "$BIGFOOT_API/applications/<application id>/interviews" \
     -H "Authorization: Bearer $BIGFOOT_TOKEN" -H "Content-Type: application/json" \
     -d '{"category": "technical", "title": "Pairing exercise", "at": "2026-11-20T17:00:00Z",
          "participants": [{"name": "Dana Lee", "role": "Staff Engineer"}]}'
   ```

Every route and field is in [`api/openapi.json`](api/openapi.json). Treat a token like a password: it can do anything to your applications and interviews, though not to your account or tokens. It expires after a year, and you can revoke it on the Account page.

### Ask Claude about your search

The API also serves an MCP server at `/mcp`, so Claude can answer "Who am I interviewing this week?" or "How many interviews have I had?" from your own data. Its tools only read: your upcoming interviews, your applications, one application with its interviews and notes, and counts. Add it to Claude Code with an access token:

```bash
claude mcp add --transport http bigfoot https://bigfoot-api.vercel.app/mcp \
  --header "Authorization: Bearer bigfoot_…"
```

Tool calls count against the token's read rate limits, like `GET` requests.

## Add jobs from Chrome

[`extension/`](extension) is a Chrome extension that adds the job you're looking at, on LinkedIn or a company's careers page, to your applications or your shortlist. To load it, open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked**, and pick the `extension/` folder. Its [README](extension/README.md) has the rest of the setup.

## Tech stack

- [Next.js 16](https://nextjs.org) and React 19, with [Auth.js](https://authjs.dev) Google sign-in and [Tailwind CSS 4](https://tailwindcss.com)
- [FastAPI](https://fastapi.tiangolo.com) (Python, in [`api/`](api)) on [Supabase](https://supabase.com) Postgres. The browser never calls it; the Next.js server does ([ADR 0001](docs/adr/0001-fastapi-behind-nextjs-with-authjs.md)), and so can a job seeker's scripts ([ADR 0003](docs/adr/0003-access-tokens-open-fastapi-to-scripts.md))

## Run it locally

You need Node.js 24, [uv](https://docs.astral.sh/uv/getting-started/installation/), a Google account, and a Supabase project.

1. Install dependencies and copy the environment file:

   ```bash
   git clone https://github.com/wisamjs/bigfoot.git && cd bigfoot
   npm install
   (cd api && uv sync)
   cp .env.example .env.local
   ```

2. Fill in `.env.local`:
   - `AUTH_SECRET` and `API_SECRET`: each from `openssl rand -base64 33`.
   - `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`: create an **OAuth client ID** of type **Web application** in [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials), with `http://localhost:3300/api/auth/callback/google` as a redirect URI. To skip Google, see [Contributing](docs/contributing.md#skip-google-sign-in).
   - `DATABASE_URL`: in Supabase, **Connect → Session pooler**, with your database password. Apply [`supabase/migrations`](supabase/migrations) to the project (SQL editor or `supabase db push`).

3. Start the API and the dev server in two terminals, then open [http://localhost:3300](http://localhost:3300):

   ```bash
   npm run dev:api
   npm run dev
   ```

## More

- [Contributing](docs/contributing.md): checks, CI, test data, the local API docs, the Chrome extension
- Runbooks: [database](docs/runbooks/database.md) (the two Supabase projects, migrations, backups), [Vercel](docs/runbooks/vercel.md) (only `main` deploys), and [firewall](docs/runbooks/firewall.md) (rate limits per IP address, and Attack Mode)
- [`GLOSSARY.md`](GLOSSARY.md): the product's terms
- [`docs/adr/`](docs/adr): design decisions
- [`AGENTS.md`](AGENTS.md): Bigfoot is built by AI coding agents working from these rules

## License

[MIT](LICENSE) © 2026 Wisam Zaghal
