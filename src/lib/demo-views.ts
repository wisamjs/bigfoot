// What the Demo's pages read (docs/adr/0015): its stored data with the fields the API derives on
// every read worked out again for now, the journey projected from it as the API projects a job
// seeker's, and the page a Demo share link opens.

import type { AccessToken, JobSeekerRecord, ShareLink } from "@/lib/api";
import { byInterviewOrder, type Application, type Interview } from "@/lib/applications";
import { applicationsCsv, dataExportJson, type ExportFormat } from "@/lib/data-export";
import { DEMO_USER, type DemoData, type DemoShareLink } from "@/lib/demo-data";
import { SHARE_LINK_ID_PATTERN, type Journey, type JourneyApplication, type JourneyInterview } from "@/lib/journey";

/** The latest of ISO timestamps or YYYY-MM-DD days, compared as the moments they are. */
function latest(values: string[]): string | undefined {
  return values.toSorted((a, b) => Date.parse(b) - Date.parse(a))[0];
}

/**
 * The application with what the API derives on every read (api/app/queries.py): each interview's
 * `completed`, in the API's order, and whether, and since when, it is waiting.
 */
export function deriveApplication(app: Application, now: Date): Application {
  const interviews: Interview[] = app.interviews
    .map((i) => ({ ...i, completed: !i.cancelled && i.at !== null && Date.parse(i.at) <= now.getTime() }))
    .toSorted(byInterviewOrder);
  const waiting = app.status === "active" && interviews.every((i) => i.completed || i.cancelled);
  const since = latest(interviews.flatMap((i) => (i.completed && i.at ? [i.at] : []))) ?? app.applied_on;
  return { ...app, interviews, is_waiting: waiting, waiting_since: waiting ? since : null };
}

/** An access token, or share link, with `expired` worked out for now. */
function withExpiry<T extends { expires_at: string; expired: boolean }>(item: T, now: Date): T {
  return { ...item, expired: Date.parse(item.expires_at) <= now.getTime() };
}

/** The Demo's data as its pages read it at `now`. */
export type DemoView = {
  applications: Application[];
  postings: DemoData["postings"];
  accessTokens: AccessToken[];
  shareLinks: DemoShareLink[];
};

export function demoView(data: DemoData, now: Date): DemoView {
  return {
    applications: data.applications.map((app) => deriveApplication(app, now)).toSorted(oldestFirst),
    postings: data.postings,
    accessTokens: data.accessTokens.map((token) => withExpiry(token, now)),
    shareLinks: data.shareLinks.map((link) => withExpiry(link, now)),
  };
}

/** The API's order for applications: applied date, then when added, then id. */
function oldestFirst(a: Application, b: Application): number {
  return a.applied_on.localeCompare(b.applied_on) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
}

/** Each application's company number: 1 for the first company applied to, the same for every application to one company. */
function companyNumbers(apps: Application[]): Map<string, number> {
  const numbers = new Map<string, number>();
  return new Map(
    apps.map((app) => {
      const company = app.company.trim().toLowerCase();
      if (!numbers.has(company)) numbers.set(company, numbers.size + 1);
      return [app.id, numbers.get(company)!];
    }),
  );
}

/**
 * The journey a viewer sees, projected from `apps` (already derived, oldest first) as the API's
 * journey_of does (api/app/routes/journey.py): Active applications and Offers, without Cancelled
 * interviews, and the other Closed applications' completed interviews for the counts.
 */
export function demoJourney(apps: Application[], sharedBy: string | null): Journey {
  const numbers = companyNumbers(apps);
  const shown = apps.filter((app) => app.status === "active" || app.outcome === "offer");
  const applications = shown.map((app): JourneyApplication => {
    const interviews = app.interviews
      .filter((i) => !i.cancelled)
      .map((i): JourneyInterview => ({ category: i.category, title: i.title, at: i.at, completed: i.completed }));
    const offer = app.outcome === "offer";
    const waiting = !offer && interviews.every((i) => i.completed);
    return {
      company: app.company,
      company_number: numbers.get(app.id)!,
      title: app.title,
      applied_on: app.applied_on,
      offer,
      is_waiting: waiting,
      waiting_since: waiting ? (latest(interviews.map((i) => i.at).filter((at): at is string => at !== null)) ?? app.applied_on) : null,
      interviews,
    };
  });
  const others = apps
    .filter((app) => app.status === "closed" && app.outcome !== "offer")
    .flatMap((app) => app.interviews.filter((i) => i.completed && i.at).map((i) => ({ at: i.at!, company_number: numbers.get(app.id)! })))
    .toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { shared_by: sharedBy, first_applied_on: apps[0]?.applied_on ?? null, applications, other_completed_interviews: others };
}

/** What a Demo share link shows this browser, as src/lib/viewer.ts's SharedPage. */
export type DemoSharedPage =
  | { kind: "journey"; journey: Journey }
  | { kind: "passcode"; sharedBy: string | null; locked: boolean }
  | { kind: "expired"; sharedBy: string | null }
  | { kind: "not_active" };

/**
 * The journey when this browser opened the link with its current passcode; otherwise the passcode
 * page, or why the link doesn't open. A stopped link and an unknown id look the same.
 */
export function demoSharedPage(data: DemoData, view: DemoView, id: string): DemoSharedPage {
  const link = SHARE_LINK_ID_PATTERN.test(id) ? view.shareLinks.find((l) => l.id === id) : undefined;
  if (!link) return { kind: "not_active" };
  if (link.expired) return { kind: "expired", sharedBy: DEMO_USER.name };
  if (data.opened[id] === link.passcode_set_at) return { kind: "journey", journey: demoJourney(view.applications, DEMO_USER.name) };
  return { kind: "passcode", sharedBy: DEMO_USER.name, locked: false };
}

/** A share link as the Account page lists it, and the export gives it: never with its passcode. */
export function listedLink({ id, label, created_at, passcode_set_at, expires_at, last_opened_at, expired }: DemoShareLink): ShareLink {
  return { id, label, created_at, passcode_set_at, expires_at, last_opened_at, expired };
}

/** The Demo's data as the Account page's download gives a job seeker theirs (src/app/account/export/route.ts). */
export function demoExport(data: DemoData, view: DemoView, format: ExportFormat, now: Date): string {
  if (format === "csv") return applicationsCsv(view.applications);
  const record: JobSeekerRecord = {
    job_seeker_id: DEMO_USER.id,
    created_at: `${data.madeOn}T00:00:00.000Z`,
    samples_seeded_at: null,
    last_seen_at: now.toISOString(),
  };
  return dataExportJson(DEMO_USER, record, view.postings, view.applications, view.accessTokens, view.shareLinks.map(listedLink), now);
}
