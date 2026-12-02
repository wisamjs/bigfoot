// npm run smoke: requests every page in scripts/pages.mjs and the endpoints below, then fails on any
// server error logged meanwhile: Cache Components prerender errors are logged by the dev server, not
// returned in the response, so build and lint miss them.
import { existsSync, readFileSync } from "node:fs";
import { needsData, pagePath } from "../scripts/page-path.mjs";
import { createTestSession, SESSION_COOKIE } from "../scripts/dev-session.mjs";
import { DEV_LOG, expect, PAGES, pageTitle, servers, showsText, test, type PageEntry } from "./browser.mts";

type Response = { status: number; location?: string; body: string };
type Check = PageEntry & { name?: string; url?: () => string; passes: (r: Response) => boolean };

const { base, apiBase } = servers();
const at = (r: Response) => new URL(r.location ?? "", base);
// Generous enough for a first compile in `next dev`; short enough that a hung request fails fast.
const REQUEST_TIMEOUT_MS = 20_000;

const checks: Check[] = [
  ...PAGES.map((page) => ({
    ...page,
    passes:
      typeof page.redirect === "string"
        ? (r: Response) => r.status >= 300 && r.status < 400 && at(r).pathname === page.redirect
        : page.redirect
          ? (r: Response) => r.body.includes("NEXT_REDIRECT")
          : (r: Response) => r.status === 200 && showsText(r.body, page.expect!),
  })),
  // Share links made before /journey used /s/<id>; next.config.ts redirects them for good.
  { path: "/s/abcdefghij", signedIn: false, passes: (r) => r.status === 308 && at(r).pathname === "/journey/abcdefghij" },
  // Home Screen manifests: the job seeker's opens the landing page; a share link's opens its
  // journey, named for nobody when no link has that id.
  { path: "/manifest.webmanifest", signedIn: false, passes: (r) => r.status === 200 && JSON.parse(r.body).start_url === "/" },
  {
    path: "/journey/abcdefghij/manifest.webmanifest",
    signedIn: false,
    passes: (r) => {
      const manifest = r.status === 200 ? JSON.parse(r.body) : {};
      return manifest.name === "Bigfoot" && manifest.start_url === "/journey/abcdefghij" && manifest.scope === "/journey/abcdefghij";
    },
  },
  // A real link's journey names its Home Screen icon for the job seeker, in <head>, where Chrome and
  // Safari read it: next.config.ts's htmlLimitedBots keeps the metadata from streaming into <body>.
  {
    name: "/journey/[id] Home Screen icon in <head> (signed in)",
    path: "/journey/[id]",
    signedIn: true,
    shareLink: "Mom & Dad",
    passes: (r) => {
      const head = r.body.slice(0, r.body.indexOf("</head>"));
      return (
        r.status === 200 &&
        head.includes('<meta name="apple-mobile-web-app-title" content="Test’s Bigfoot"/>') &&
        /<link rel="manifest" href="\/journey\/[\w-]{10}\/manifest\.webmanifest"\/>/.test(head)
      );
    },
  },
  // Home's old address redirects for good, with its query string. cspell:ignore dashboard
  {
    path: "/dashboard?month=2026-12&day=2026-12-04",
    signedIn: true,
    passes: (r) => r.status === 308 && at(r).pathname + at(r).search === "/home?month=2026-12&day=2026-12-04",
  },
  { path: "/api/auth/providers", signedIn: false, passes: (r) => r.status === 200 && r.body.includes('"google"') },
  // The API rejects requests without a token from the Next.js server.
  {
    name: "API /applications (signed out)",
    path: "/applications",
    signedIn: false,
    url: () => `${apiBase}/applications`,
    passes: (r) => r.status === 401,
  },
];

for (const check of checks) {
  test(check.name ?? pageTitle(check), async ({ request, jobSeekers }) => {
    // A check on data is the data job seeker's, any other signed-in one the dev-session test user's.
    const jobSeeker = needsData(check) ? jobSeekers.full : undefined;
    const target = check.url?.() ?? base + (await pagePath(check, jobSeeker));
    const headers: Record<string, string> = check.signedIn ? { cookie: `${SESSION_COOKIE}=${await createTestSession(jobSeeker)}` } : {};
    const res = await request.get(target, { headers, maxRedirects: 0, timeout: REQUEST_TIMEOUT_MS });
    const response = { status: res.status(), location: res.headers().location, body: await res.text() };
    expect(check.passes(response), `unexpected response (status ${response.status})`).toBe(true);
  });
}

/** Server-side errors appended to the dev log since this run began (e2e/global-setup.mts). */
function newLogErrors() {
  if (!existsSync(DEV_LOG)) return [];
  return readFileSync(DEV_LOG, "utf8")
    .slice(Number(process.env.DEV_LOG_OFFSET ?? 0))
    .split("\n")
    .flatMap((line) => {
      try {
        const entry = JSON.parse(line);
        return entry?.source === "Server" && entry.level === "ERROR" ? [`server error: ${entry.message.split("\n")[0]}`] : [];
      } catch {
        return [];
      }
    });
}

// Last, as the tests above run in order. The dev server validates prerendering after responding, and
// nothing says when it's done, so the log gets a moment to flush.
test("no server errors in the dev server's log", async () => {
  await new Promise((r) => setTimeout(r, 1500));
  expect(newLogErrors(), `Full log: ${DEV_LOG}`).toEqual([]);
});
