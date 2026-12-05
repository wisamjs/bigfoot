// Which roles reply (GLOSSARY.md, Reports): how often each kind of role has heard back, all time,
// so the job seeker aims where companies answer. Worked out each time, never stored.
import { LOCATION_OPTIONS, postingHost, SOURCE_OPTIONS, SOURCES, type Application, type Source } from "@/lib/applications";
import { heardBack, tooNewToCount, usualWait } from "@/lib/reports";

/** The ways applications are grouped, in the order the card lists them. */
export const GROUPINGS = ["source", "level", "location", "salary", "board"] as const;
export type Grouping = (typeof GROUPINGS)[number];

export const GROUPING_LABELS: Record<Grouping, string> = {
  source: "How you applied",
  level: "Level in the title",
  location: "Location",
  salary: "Salary on the posting",
  board: "Job board",
};

/** A group's applications not too new to count, and how many of them heard back. */
export type RoleGroup = { name: string; heardBack: number; count: number };

/** A grouping's groups with enough applications, highest heard-back rate first. */
export type RoleGrouping = { grouping: Grouping; groups: RoleGroup[] };

/** A grouping whose best group hears back at least `GAP` times as often as its worst. */
export type Gap = { grouping: Grouping; best: RoleGroup; worst: RoleGroup };

export type WhichRolesReply = {
  /** Groupings with at least one group shown, in GROUPINGS' order. */
  groupings: RoleGrouping[];
  /** At most `GAPS_SHOWN`, largest first. */
  gaps: Gap[];
};

/** A group shows with at least this many applications. */
const GROUP_NEEDED = 5;
/** A gap worth acting on: the best group's rate is at least this many times the worst's. */
const GAP = 1.5;
const GAPS_SHOWN = 2;

/** Levels, in the order a title is searched for them: the first found names its group. */
const LEVELS = ["Principal", "Staff", "Senior", "Lead", "Manager", "Director", "Head"] as const;
const LEVEL_PATTERNS = LEVELS.map((level) => ({ level, pattern: new RegExp(`\\b${level}\\b`, "i") }));

export const NO_LEVEL = "No level";
export const NO_LOCATION = "Not set";
export const NO_SALARY = "Not listed";
export const OTHER_BOARD = "Other";

/** The level a title names, the first LEVELS lists, else NO_LEVEL. */
export function levelGroup(title: string): string {
  return LEVEL_PATTERNS.find(({ pattern }) => pattern.test(title))?.level ?? NO_LEVEL;
}

/** Dollars, then a number with or without thousands' commas, then an optional k; or a number and a k. */
const AMOUNT = /\$\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b)?|\b(\d[\d,]*(?:\.\d+)?)\s*k\b/i;
/** A smaller first amount isn't a yearly salary, such as an hourly rate. */
const SALARY_MIN = 1_000;
const BAND = 20_000;

/**
 * The first amount in a salary's free text, best effort: "$160,000", "160k", and "$150k–$180k" (its
 * first amount) all read; null for anything else.
 */
export function salaryAmount(salary: string | null): number | null {
  const match = salary?.match(AMOUNT);
  if (!match) return null;
  const amount = Number((match[1] ?? match[3]).replaceAll(",", "")) * (match[2] || match[3] ? 1_000 : 1);
  return Number.isFinite(amount) && amount >= SALARY_MIN ? amount : null;
}

/** The $20k band of the salary's first amount, else NO_SALARY. */
export function salaryGroup(salary: string | null): string {
  const amount = salaryAmount(salary);
  if (amount === null) return NO_SALARY;
  const low = Math.floor(amount / BAND) * (BAND / 1_000);
  return `$${low}k–${low + BAND / 1_000}k`;
}

/** The job board the posting link is on: Ashby, Greenhouse, or Other. */
export function boardGroup(url: string | null): string {
  const host = postingHost(url) ?? "";
  if (host === "ashbyhq.com" || host.endsWith(".ashbyhq.com")) return "Ashby";
  if (host === "greenhouse.io" || host.endsWith(".greenhouse.io")) return "Greenhouse";
  return OTHER_BOARD;
}

const GROUP_OF: Record<Grouping, (app: Application) => string> = {
  source: (app) => SOURCE_OPTIONS[app.source].label,
  level: (app) => levelGroup(app.title),
  location: (app) => (app.location ? LOCATION_OPTIONS[app.location].label : NO_LOCATION),
  salary: (app) => salaryGroup(app.salary),
  board: (app) => boardGroup(app.posting_url),
};

export function replyRate({ heardBack, count }: RoleGroup): number {
  return heardBack / count;
}

function highestFirst(a: RoleGroup, b: RoleGroup): number {
  return replyRate(b) - replyRate(a) || b.count - a.count || a.name.localeCompare(b.name);
}

function grouped(counted: Application[], grouping: Grouping): RoleGrouping {
  const groups = [...Map.groupBy(counted, GROUP_OF[grouping])]
    .map(([name, apps]) => ({ name, heardBack: apps.filter(heardBack).length, count: apps.length }))
    .filter(({ count }) => count >= GROUP_NEEDED)
    .toSorted(highestFirst);
  return { grouping, groups };
}

/** How often the worst group hears back for each time the best does: 0 to 1. */
export function gapShare({ best, worst }: Gap): number {
  return replyRate(worst) / replyRate(best);
}

function gap({ grouping, groups }: RoleGrouping): Gap[] {
  const [best, worst] = [groups.at(0), groups.at(-1)];
  // Cross-multiplied, so exactly 1.5 times isn't lost to rounding.
  return best && worst && best.heardBack > 0 && best.heardBack * worst.count >= GAP * worst.heardBack * best.count
    ? [{ grouping, best, worst }]
    : [];
}

/** Heard-back rates by source, level, location, salary, and job board, all time, over applications not too new to count. */
export function whichRolesReply(applications: Application[], today: Date): WhichRolesReply {
  const tooNew = tooNewToCount(usualWait(applications), today);
  const counted = applications.filter((app) => !tooNew(app));
  const groupings = GROUPINGS.map((grouping) => grouped(counted, grouping)).filter(({ groups }) => groups.length > 0);
  return {
    groupings,
    gaps: groupings
      .flatMap(gap)
      .toSorted((a, b) => gapShare(a) - gapShare(b))
      .slice(0, GAPS_SHOWN),
  };
}

/** A source as a gap's sentence names it, as its subject and as what it's compared with. */
const SOURCE_WORDS: Record<Source, { subject: string; object: string }> = {
  posting: { subject: "Applications to the posting", object: "applications to the posting" },
  referral: { subject: "Referrals", object: "referrals" },
  recruiter: { subject: "Roles a recruiter brought", object: "roles a recruiter brought" },
  cold_contact: { subject: "Cold contacts", object: "cold contacts" },
  other: { subject: "Applications made another way", object: "those made another way" },
};

/** The source a group's name, its label, stands for. */
function sourceNamed(name: string): Source {
  const source = SOURCES.find((s) => SOURCE_OPTIONS[s].label === name);
  if (!source) throw new Error(`No source is labelled ${name}`);
  return source;
}

/** A group as the subject of a gap's sentence: the group that replies less. */
const SUBJECTS: Record<Grouping, (name: string) => string> = {
  source: (name) => SOURCE_WORDS[sourceNamed(name)].subject,
  level: (name) => (name === NO_LEVEL ? "Roles with no level" : `${name} roles`),
  location: (name) => (name === NO_LOCATION ? "Roles with no location" : `${name} roles`),
  salary: (name) => (name === NO_SALARY ? "Roles with no salary listed" : `Roles paying ${name}`),
  board: (name) => (name === OTHER_BOARD ? "Roles on other job boards" : `Roles on ${name}`),
};

/** A group as what a gap's sentence compares with: the group that replies most. */
const OBJECTS: Record<Grouping, (name: string) => string> = {
  source: (name) => SOURCE_WORDS[sourceNamed(name)].object,
  level: (name) => (name === NO_LEVEL ? "those with no level" : name),
  location: (name) => (name === NO_LOCATION ? "those with no location" : name),
  salary: (name) => (name === NO_SALARY ? "those with no salary listed" : name),
  board: (name) => (name === OTHER_BOARD ? "other job boards" : name),
};

/** How often, in words, for a share of at most two thirds: the nearest of these. */
const HOW_OFTEN = [
  { share: 1 / 4, words: "a quarter as often as" },
  { share: 1 / 3, words: "a third as often as" },
  { share: 1 / 2, words: "half as often as" },
  { share: 2 / 3, words: "two thirds as often as" },
];
/** Below this share, "a quarter" overstates it. */
const FAR_LESS = 1 / 8;

function howOften(share: number): string {
  if (share < FAR_LESS) return "far less often than";
  return HOW_OFTEN.reduce((near, next) => (Math.abs(next.share - share) < Math.abs(near.share - share) ? next : near)).words;
}

/** A gap as a sentence: its worst group, how often it replies, and its best. */
export function gapSentence(gap: Gap): string {
  return `${SUBJECTS[gap.grouping](gap.worst.name)} reply ${howOften(gapShare(gap))} ${OBJECTS[gap.grouping](gap.best.name)}`;
}
