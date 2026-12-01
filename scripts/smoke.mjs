#!/usr/bin/env node
// Smoke test: request every page in scripts/pages.mjs, plus the auth and API endpoints below,
// then fail on any server error
// logged while serving them. Catches request-time render errors that build and lint miss
// (e.g. Cache Components prerender errors, which are logged by the dev server, not returned
// in the response).
//
// Uses this checkout's dev server and API via scripts/servers.mjs: SMOKE_URL
// (default http://localhost:3300) and API_URL (default http://localhost:8000) when they serve this
// checkout, otherwise its own on free ports. A started API reads the test schema
// (scripts/test-schema.mjs), rebuilt as it starts.
// Server errors are read from .next/dev/logs/next-development.log, which every dev server writes.
// Stops after 5 minutes, naming the page it was on, and names other checkouts' running browser
// checks at the start and under a failure (scripts/check-run.mjs).
import { existsSync, readFileSync, statSync } from "node:fs";
import { startCheck } from "./check-run.mjs";
import { showsText } from "./chrome.mjs";
import { withTestApplications } from "./dev-applications.mjs";
import { createTestSession, SESSION_COOKIE } from "./dev-session.mjs";
import { needsData, pagePath } from "./page-path.mjs";
import { PAGES } from "./pages.mjs";
import { ensureServers } from "./servers.mjs";

let place = "starting the servers";
startCheck("smoke", () => place);
const { base, apiBase } = await ensureServers(
  process.env.SMOKE_URL ?? "http://localhost:3300",
  process.env.API_URL ?? "http://localhost:8000",
);
const LOG = ".next/dev/logs/next-development.log";
// Not the dev-session test user, so whatever that user has stays as it was. Holds the applications
// that pages with an `application` open (scripts/page-path.mjs).
const DATA_JOB_SEEKER_ID = "smoke-user";
// Generous enough for a first compile in `next dev`; short enough that a hung request fails fast.
const REQUEST_TIMEOUT_MS = 20_000;

const checks = [
  ...PAGES.map((page) => ({
    ...page,
    expect:
      typeof page.redirect === "string"
        ? (r) => r.status >= 300 && r.status < 400 && new URL(r.location ?? "", base).pathname === page.redirect
        : page.redirect
          ? (r) => r.body.includes("NEXT_REDIRECT")
          : (r) => r.status === 200 && showsText(r.body, page.expect),
  })),
  // Share links made before BIG-197 used /s/<id>; next.config.ts redirects them for good.
  {
    path: "/s/abcdefghij",
    signedIn: false,
    expect: (r) => r.status === 308 && new URL(r.location ?? "", base).pathname === "/journey/abcdefghij",
  },
  // Home Screen manifests (BIG-298): the job seeker's opens the landing page; a share link's opens its
  // journey, named for nobody when no link has that id.
  {
    path: "/manifest.webmanifest",
    signedIn: false,
    expect: (r) => r.status === 200 && JSON.parse(r.body).start_url === "/",
  },
  {
    path: "/journey/abcdefghij/manifest.webmanifest",
    signedIn: false,
    expect: (r) => {
      const manifest = r.status === 200 ? JSON.parse(r.body) : {};
      return manifest.name === "Bigfoot" && manifest.start_url === "/journey/abcdefghij" && manifest.scope === "/journey/abcdefghij";
    },
  },
  // A real link's journey names its Home Screen icon for the job seeker, in <head>, where Chrome and
  // Safari read it: next.config.ts's htmlLimitedBots keeps the metadata from streaming into <body>.
  {
    path: "/journey/[id]",
    signedIn: true,
    shareLink: "Mom & Dad",
    expect: (r) => {
      const head = r.body.slice(0, r.body.indexOf("</head>"));
      return (
        r.status === 200 &&
        head.includes('<meta name="apple-mobile-web-app-title" content="Test’s Bigfoot"/>') &&
        /<link rel="manifest" href="\/journey\/[\w-]{10}\/manifest\.webmanifest"\/>/.test(head)
      );
    },
  },
  // Home's old address (BIG-262) redirects for good, with its query string. cspell:ignore dashboard
  {
    path: "/dashboard?month=2026-12&day=2026-12-04",
    signedIn: true,
    expect: (r) => {
      const to = new URL(r.location ?? "", base);
      return r.status === 308 && to.pathname + to.search === "/home?month=2026-12&day=2026-12-04";
    },
  },
  { path: "/api/auth/providers", signedIn: false, expect: (r) => r.status === 200 && r.body.includes('"google"') },
  // The API rejects requests without a token from the Next.js server.
  { url: () => `${apiBase}/applications`, signedIn: false, expect: (r) => r.status === 401 },
];

/** Server-side errors appended to the dev log since `offset`. */
function newLogErrors(offset) {
  if (!existsSync(LOG)) return [];
  return readFileSync(LOG, "utf8")
    .slice(offset)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((entry) => entry?.source === "Server" && entry.level === "ERROR");
}

const logOffset = existsSync(LOG) ? statSync(LOG).size : 0;
const cookie = `${SESSION_COOKIE}=${await createTestSession()}`;
const holdsData = checks.some(needsData);
const dataCookie = holdsData ? `${SESSION_COOKIE}=${await createTestSession(DATA_JOB_SEEKER_ID)}` : "";
let failed = 0;

/** The request headers for a check: signed out sends none, and a check on data uses the data user. */
function headersFor(check) {
  if (!check.signedIn) return {};
  return { cookie: needsData(check) ? dataCookie : cookie };
}

/** Runs one check, printing its result; true when it passed. */
async function runCheck(check) {
  const path = check.url ? null : await pagePath(check, DATA_JOB_SEEKER_ID);
  const target = check.url ? check.url() : base + path;
  const label = `${check.url ? target : path} (${check.signedIn ? "signed in" : "signed out"})`;
  place = label;
  let result;
  try {
    const res = await fetch(target, {
      headers: headersFor(check),
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    result = { status: res.status, location: res.headers.get("location"), body: await res.text() };
  } catch (error) {
    console.error(`✗ ${label}: ${error.name === "TimeoutError" ? `no response in ${REQUEST_TIMEOUT_MS / 1000}s` : error.message}`);
    return false;
  }
  if (check.expect(result)) {
    console.log(`✓ ${label}`);
    return true;
  }
  console.error(`✗ ${label}: unexpected response (status ${result.status})`);
  return false;
}

async function runChecks() {
  for (const check of checks) {
    if (!(await runCheck(check))) failed++;
  }
}

if (holdsData) await withTestApplications(DATA_JOB_SEEKER_ID, runChecks);
else await runChecks();

// The dev server validates prerendering after responding; give the log a moment to flush.
place = "reading the dev server's log";
await new Promise((r) => setTimeout(r, 1500));
for (const entry of newLogErrors(logOffset)) {
  console.error(`✗ server error: ${entry.message.split("\n")[0]}`);
  failed++;
}

// Exit explicitly: the servers' output pipes would otherwise keep Node running after the
// result is printed. The exit handler stops the servers this run started.
if (failed) {
  console.error(`\n${failed} smoke check(s) failed. Full log: ${LOG}`);
  process.exit(1);
}
console.log("\nAll smoke checks passed");
process.exit(0);
