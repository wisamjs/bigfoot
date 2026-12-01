import "server-only";
import * as Sentry from "@sentry/nextjs";
import { SignJWT } from "jose";
import { cacheLife, cacheTag } from "next/cache";
import { accountTag } from "@/lib/account";
import {
  applicationsTag,
  type Application,
  type ApplicationChanges,
  type Interview,
  type InterviewFields,
  type NewApplication,
  type NewPosting,
  type Posting,
  type PostingFields,
} from "@/lib/applications";
import type { Journey, ShareLinkStatus } from "@/lib/journey";
import { jobSeekerTag } from "@/lib/sentry";

// Client for the FastAPI service (api/). Every request carries a short-lived token naming the
// job seeker; FastAPI scopes all reads and writes to that job seeker (docs/adr/0001).

/** Where the API is. Also the address a job seeker's scripts call with an access token (docs/adr/0003). */
export const API_URL = process.env.API_URL ?? "http://localhost:8000";

/**
 * Sent on every call to the API, so its firewall skips its per-IP limit for this server
 * (docs/runbooks/firewall.md): every job seeker's and viewer's calls come from a few Vercel
 * addresses. The web app's own firewall rule and the API's per-job-seeker limits still count them.
 */
export const API_FIREWALL_HEADER = "x-bigfoot-firewall-key";
function firewallHeaders(): Record<string, string> {
  const key = process.env.API_FIREWALL_KEY;
  return key ? { [API_FIREWALL_HEADER]: key } : {};
}

/**
 * How long the signed-in pages' reads are kept (docs/adr/0006). stale: the browser reuses a page it
 * already holds, with no request, for 5 minutes, so going back shows it at once; it is also the least
 * a read needs for a prefetch to carry it. revalidate: after a minute the server refreshes the read
 * in the background on the next visit. expire: after an hour unused, the next visit waits for the API.
 */
const PAGE_CACHE_LIFE = { stale: 300, revalidate: 60, expire: 3600 };

/** Why a posting link gave no posting to add (BIG-284); `board` is null for an unsupported link. */
export type PostingProblem = {
  reason: "unsupported" | "not_found" | "unreachable";
  board: "ashby" | "greenhouse" | null;
};

const POSTING_REASONS: ReadonlySet<unknown> = new Set(["unsupported", "not_found", "unreachable"]);
const POSTING_BOARDS: ReadonlySet<unknown> = new Set(["ashby", "greenhouse", null]);

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** For a validation error (422): each field's message, keyed by field name. */
    readonly fieldErrors?: Record<string, string>,
    /** For a posting link that gave no posting (422 or 502): why. */
    readonly postingProblem?: PostingProblem,
  ) {
    super(message);
  }
}

async function token(jobSeekerId: string) {
  const secret = process.env.API_SECRET;
  if (!secret) throw new Error("API_SECRET is not set (see .env.example)");
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(jobSeekerId)
    .setIssuer("bigfoot-web")
    .setAudience("bigfoot-api")
    .setIssuedAt()
    .setExpirationTime("60s")
    .sign(new TextEncoder().encode(secret));
}

/** Names the job seeker to Sentry (a hash only) so errors in the requests that follow carry it. */
async function identify(jobSeekerId: string) {
  Sentry.setUser({ id: await sentryUserId(jobSeekerId) });
}

/**
 * The hash, kept: it never changes for an id. Hashing is async work, and a prefetch stops at async
 * work that isn't cached, so without this no prefetch would carry a page that reads the API (BIG-205).
 */
async function sentryUserId(jobSeekerId: string) {
  "use cache";
  cacheLife("max");
  return jobSeekerTag(jobSeekerId);
}

async function request<T>(jobSeekerId: string, path: string, init: { method?: string; body?: unknown } = {}) {
  // Errors in this request name the job seeker by a hash only. Sentry's fetch instrumentation
  // adds the sentry-trace and baggage headers, so the API's spans join this trace.
  await identify(jobSeekerId);
  return send<T>(jobSeekerId, path, init);
}

/** `request` without the Sentry call, for code that runs inside a cache (`use cache`) and so only on a miss. */
async function send<T>(jobSeekerId: string, path: string, init: { method?: string; body?: unknown } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...firewallHeaders(),
      authorization: `Bearer ${await token(jobSeekerId)}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!res.ok) {
    const { message, fieldErrors, postingProblem } = await apiError(res);
    throw new ApiError(res.status, message, fieldErrors, postingProblem);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const FIELD_LABELS: Record<string, string> = {
  company: "Company",
  title: "Title",
  posting_url: "Posting link",
  location: "Location",
  office_days: "Days in office",
  salary: "Salary",
  applied_on: "Applied date",
  status: "Status",
  outcome: "Outcome",
  done_on: "Done date",
  outcome_note: "Outcome note",
  category: "Interview category",
  at: "Interview date",
  what_they_asked: "What they asked",
  how_it_went: "How it went",
  takeaway: "Takeaway for next time",
  prep_notes: "Prep notes",
  participants: "Participants",
  name: "Name",
  label: "Who it’s for",
  passcode: "Passcode",
};

/**
 * FastAPI errors: {detail: string} or, for validation, {detail: [{loc, msg}]}. A validation error
 * also gives each field's message, worded to stand alone beside that field. A posting link that
 * gave no posting adds its `reason` and `board` to the detail.
 */
async function apiError(
  res: Response,
): Promise<{ message: string; fieldErrors?: Record<string, string>; postingProblem?: PostingProblem }> {
  try {
    const { detail, reason, board } = await res.json();
    if (typeof detail === "string" && POSTING_REASONS.has(reason) && POSTING_BOARDS.has(board)) {
      return { message: detail, postingProblem: { reason, board } as PostingProblem };
    }
    if (typeof detail === "string") return { message: detail };
    if (Array.isArray(detail)) {
      const problems = detail.map((d: { loc?: unknown[]; msg?: string }) => {
        // A participant's role or name ("body", "participants", 0, "role") belongs to the participants field.
        const field = d.loc?.includes("participants") ? "participants" : String(d.loc?.at(-1) ?? "");
        const message = `${FIELD_LABELS[field] ?? "A field"} ${(d.msg ?? "is invalid").replace(/^Value error, /, "")}`;
        return [field, message] as const;
      });
      return {
        message: problems.map(([, message]) => message).join("; "),
        fieldErrors: Object.fromEntries(problems.filter(([field]) => field in FIELD_LABELS)),
      };
    }
  } catch {}
  return { message: `Request failed (${res.status})` };
}

/** Records the job seeker, and when they were last seen. Idempotent. */
export function onboard(jobSeekerId: string) {
  return request<void>(jobSeekerId, "/me/onboard", { method: "POST" });
}

/** What the database holds about the job seeker besides their applications (GET /me). */
export type JobSeekerRecord = {
  /** The Google account id. */
  job_seeker_id: string;
  /** ISO timestamp: when they first signed in. */
  created_at: string;
  /** ISO timestamp: when they received sample applications; null if they never did (BIG-326). */
  samples_seeded_at: string | null;
  last_seen_at: string;
};

/** The job seeker's own record; null if they were never onboarded. */
export async function getJobSeeker(jobSeekerId: string) {
  try {
    return await request<JobSeekerRecord>(jobSeekerId, "/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Deletes the job seeker and all of their applications. Idempotent. */
export function deleteAccount(jobSeekerId: string) {
  return request<void>(jobSeekerId, "/me", { method: "DELETE" });
}

/** An access token (GLOSSARY.md) as the API lists it: never the secret, which Bigfoot doesn't store. */
export type AccessToken = {
  id: string;
  name: string;
  /** ISO timestamps. */
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  /** Derived by the API: `expires_at` has passed, so the token no longer works. */
  expired: boolean;
};

/** An access token as returned once, when created: `token` is the secret. */
export type NewAccessToken = AccessToken & { token: string };

export function listAccessTokens(jobSeekerId: string) {
  return request<AccessToken[]>(jobSeekerId, "/me/access-tokens");
}

/**
 * The job seeker's access tokens, kept like `getApplications` for the Account page (BIG-205). Their
 * changes through the Account Server Actions expire them at once; a token's last use by a script
 * shows once the lifetime runs out. `listAccessTokens` always asks the API.
 */
export async function getAccessTokens(jobSeekerId: string) {
  await identify(jobSeekerId);
  return cachedAccessTokens(jobSeekerId);
}

async function cachedAccessTokens(jobSeekerId: string) {
  "use cache";
  cacheTag(accountTag(jobSeekerId));
  cacheLife(PAGE_CACHE_LIFE);
  return send<AccessToken[]>(jobSeekerId, "/me/access-tokens");
}

export function createAccessToken(jobSeekerId: string, name: string) {
  return request<NewAccessToken>(jobSeekerId, "/me/access-tokens", { method: "POST", body: { name } });
}

export function revokeAccessToken(jobSeekerId: string, id: string) {
  return request<void>(jobSeekerId, `/me/access-tokens/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** A share link (GLOSSARY.md) as the API lists it: never the passcode, which Bigfoot doesn't store. */
export type ShareLink = {
  /** 10 URL-safe characters: the link is `/journey/<id>`. */
  id: string;
  label: string;
  /** ISO timestamps. */
  created_at: string;
  passcode_set_at: string;
  expires_at: string;
  last_opened_at: string | null;
  /** Derived by the API: `expires_at` has passed, so the link no longer opens. */
  expired: boolean;
};

/** A share link as returned when created or when its passcode changes: the one time `passcode` is shown. */
export type NewShareLink = ShareLink & { passcode: string };

export function listShareLinks(jobSeekerId: string) {
  return request<ShareLink[]>(jobSeekerId, "/me/share-links");
}

/**
 * The job seeker's share links, kept like `getApplications` for the Account page (BIG-205). Their
 * changes through the Account Server Actions expire them at once; a viewer opening one shows once the
 * lifetime runs out. `listShareLinks` always asks the API.
 */
export async function getShareLinks(jobSeekerId: string) {
  await identify(jobSeekerId);
  return cachedShareLinks(jobSeekerId);
}

async function cachedShareLinks(jobSeekerId: string) {
  "use cache";
  cacheTag(accountTag(jobSeekerId));
  cacheLife(PAGE_CACHE_LIFE);
  return send<ShareLink[]>(jobSeekerId, "/me/share-links");
}

/** `sharedBy` is the job seeker's name as their viewers see it: "Shared by Wisam Zaghal". */
export function createShareLink(jobSeekerId: string, label: string, passcode: string, sharedBy: string) {
  return request<NewShareLink>(jobSeekerId, "/me/share-links", {
    method: "POST",
    body: { label, passcode, shared_by: sharedBy },
  });
}

export function renewShareLink(jobSeekerId: string, id: string) {
  return request<ShareLink>(jobSeekerId, `/me/share-links/${encodeURIComponent(id)}/renew`, { method: "POST" });
}

export function changeShareLinkPasscode(jobSeekerId: string, id: string, passcode: string) {
  return request<NewShareLink>(jobSeekerId, `/me/share-links/${encodeURIComponent(id)}/passcode`, {
    method: "PUT",
    body: { passcode },
  });
}

export function stopSharing(jobSeekerId: string, id: string) {
  return request<void>(jobSeekerId, `/me/share-links/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * The journey every share link of the job seeker shows, for their own preview (BIG-198). The same
 * projection a viewer reads, but it marks no link as opened, and `shared_by` is null.
 */
export function previewJourney(jobSeekerId: string) {
  return request<Journey>(jobSeekerId, "/me/journey");
}

// A viewer's side of a share link (docs/adr/0008). No job seeker signs these requests: the status
// and passcode check need no token, and the journey takes the viewer token the check returned.

async function viewerRequest<T>(path: string, init: { method?: string; body?: unknown; viewerToken?: string } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...firewallHeaders(),
      ...(init.viewerToken ? { authorization: `Bearer ${init.viewerToken}` } : {}),
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!res.ok) throw new ApiError(res.status, (await apiError(res)).message);
  return (await res.json()) as T;
}

/** What a share link's passcode page shows; null when no link has this id (stopped, or never made). */
export async function getShareLinkStatus(id: string) {
  try {
    return await viewerRequest<ShareLinkStatus>(`/share-links/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** A viewer token for the link when the passcode is right. ApiError 401 wrong, 423 locked, 410 expired, 404 not active. */
export function openShareLink(id: string, passcode: string) {
  return viewerRequest<{ token: string; expires_at: string }>(`/share-links/${encodeURIComponent(id)}/viewer-token`, {
    method: "POST",
    body: { passcode },
  });
}

/** The link's journey. ApiError 401 when the token is no good for it, 410 expired, 404 not active. */
export function getJourney(id: string, viewerToken: string) {
  return viewerRequest<Journey>(`/share-links/${encodeURIComponent(id)}/journey`, { viewerToken });
}

/** Every application, straight from the API (the data download). */
export function listApplications(jobSeekerId: string) {
  return request<Application[]>(jobSeekerId, "/applications");
}

/** Every posting, straight from the API (the data download). */
export function listPostings(jobSeekerId: string) {
  return request<Posting[]>(jobSeekerId, "/postings");
}

/**
 * The job seeker's applications, kept for a few minutes so going back to a page doesn't wait on the
 * API again (docs/adr/0006). Their changes through the Server Actions expire it at once. Changes made
 * with an access token (docs/adr/0003, such as the calendar cron) go straight to the API, so they show
 * once the lifetime below runs out. Use this for pages; `listApplications` always asks the API.
 */
export async function getApplications(jobSeekerId: string): Promise<Application[]> {
  // Outside the cached function: inside it, the call would run only on a miss.
  await identify(jobSeekerId);
  return cachedApplications(jobSeekerId);
}

/**
 * The job seeker's postings (GLOSSARY.md, BIG-304), newest first, kept like `getApplications` and under
 * the same tag, since Mark applied moves one into the applications.
 */
export async function getPostings(jobSeekerId: string): Promise<Posting[]> {
  await identify(jobSeekerId);
  return cachedPostings(jobSeekerId);
}

// Not exported, so no caller can read another job seeker's applications or postings by passing their
// id; the id is part of the cache key and of the tag.
async function cachedApplications(jobSeekerId: string) {
  "use cache";
  cacheTag(applicationsTag(jobSeekerId));
  cacheLife(PAGE_CACHE_LIFE);
  return send<Application[]>(jobSeekerId, "/applications");
}

async function cachedPostings(jobSeekerId: string) {
  "use cache";
  cacheTag(applicationsTag(jobSeekerId));
  cacheLife(PAGE_CACHE_LIFE);
  return send<Posting[]>(jobSeekerId, "/postings");
}

export function createApplication(jobSeekerId: string, fields: NewApplication) {
  return request<Application>(jobSeekerId, "/applications", { method: "POST", body: fields });
}

/** What adding from a posting link sends (BIG-284): any company and title typed win over the posting's. */
export type FromLinkFields = { posting_url: string; company?: string; title?: string };

/**
 * Reads the posting at an Ashby or Greenhouse link and adds it as an application, applied on
 * `applied_on`. A link that gives no posting throws an ApiError with its `postingProblem`, unless the
 * company and title were both sent.
 */
export function createApplicationFromLink(jobSeekerId: string, fields: FromLinkFields & { applied_on: string }) {
  return request<Application>(jobSeekerId, "/applications/from-link", { method: "POST", body: fields });
}

export function createPosting(jobSeekerId: string, fields: NewPosting) {
  return request<Posting>(jobSeekerId, "/postings", { method: "POST", body: fields });
}

/** Reads the posting at an Ashby or Greenhouse link and saves it, as `createApplicationFromLink` adds one. */
export function createPostingFromLink(jobSeekerId: string, fields: FromLinkFields) {
  return request<Posting>(jobSeekerId, "/postings/from-link", { method: "POST", body: fields });
}

export function updatePosting(jobSeekerId: string, id: string, changes: Partial<PostingFields>) {
  return request<Posting>(jobSeekerId, `/postings/${encodeURIComponent(id)}`, { method: "PATCH", body: changes });
}

/** Mark applied (GLOSSARY.md, posting): the posting becomes an In progress application with the same id. */
export function markApplied(jobSeekerId: string, id: string, appliedOn: string) {
  return request<Application>(jobSeekerId, `/postings/${encodeURIComponent(id)}/apply`, {
    method: "POST",
    body: { applied_on: appliedOn },
  });
}

export function deletePosting(jobSeekerId: string, id: string) {
  return request<void>(jobSeekerId, `/postings/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function updateApplication(jobSeekerId: string, id: string, changes: ApplicationChanges) {
  return request<Application>(jobSeekerId, `/applications/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: changes,
  });
}

export function deleteApplication(jobSeekerId: string, id: string) {
  return request<void>(jobSeekerId, `/applications/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function listInterviews(jobSeekerId: string, applicationId: string) {
  return request<Interview[]>(jobSeekerId, `/applications/${encodeURIComponent(applicationId)}/interviews`);
}

/**
 * The API's body for some interview fields: `noDate` is the forms' choice of no date (Date TBD, or
 * Didn't happen on a Done application), which the API reads as `at: null` (docs/adr/0009), so it
 * becomes that and isn't sent itself.
 */
export function interviewBody({ noDate, ...fields }: Partial<InterviewFields>): Partial<InterviewFields> {
  return noDate ? { ...fields, at: null } : fields;
}

export function createInterview(jobSeekerId: string, applicationId: string, fields: Partial<InterviewFields>) {
  return request<Interview>(jobSeekerId, `/applications/${encodeURIComponent(applicationId)}/interviews`, {
    method: "POST",
    body: interviewBody(fields),
  });
}

export function updateInterview(jobSeekerId: string, applicationId: string, id: string, changes: Partial<InterviewFields>) {
  return request<Interview>(jobSeekerId, `/applications/${encodeURIComponent(applicationId)}/interviews/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: interviewBody(changes),
  });
}

export function deleteInterview(jobSeekerId: string, applicationId: string, id: string) {
  return request<void>(jobSeekerId, `/applications/${encodeURIComponent(applicationId)}/interviews/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
