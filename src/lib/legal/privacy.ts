// Versioning for the Privacy Policy at /privacy. Kept outside the page so it can be tested and
// reused (e.g. a notice on Home when the policy changes).

import { utcLongDate } from "@/lib/format";

/** The date the current version of the policy takes effect (ISO yyyy-mm-dd). */
export const PRIVACY_EFFECTIVE_DATE = "2026-12-02";

/** Newest first. The first entry's date must equal PRIVACY_EFFECTIVE_DATE. */
export const PRIVACY_CHANGES: readonly { date: string; summary: string }[] = [
  {
    date: "2026-12-02",
    summary:
      "A Closed application’s outcome is now Offer or No offer, with an optional cause saying why it closed, such as Rejected, No response, or Declined offer. We store the cause with the application, include it in your data download, and clear it when you reopen the application. Someone you give a share link never sees it.",
  },
  {
    date: "2026-11-29",
    summary:
      "To stop any one person or script from overloading Bigfoot, we now count how many requests you and each of your access tokens make each minute. We store each count under a one-way, keyed hash, never your account id or a token, and delete it within 10 minutes. When your browser blocks part of a page under our security settings, it now reports that to Sentry, our error-reporting service, with the page’s address and your IP address.",
  },
  {
    date: "2026-11-28",
    summary:
      "Each interview now records who you’re meeting: the names and roles of people you interview with, which you enter (a role is required, a name is optional). We store them with the application, include them in your data download, and delete each person once no interview has them, or with the application or your account. Someone you give a share link never sees them.",
  },
  {
    date: "2026-11-27",
    summary:
      "Someone you give a share link and its passcode can now open it and see your journey: your name, your Active applications and Offers, and their interviews’ titles, categories, and times, never salaries, job postings, locations, or notes. We now store your name with each share link you make, when a link was last opened, and the time of each wrong passcode typed for it (deleted after 15 minutes). Opening a link sets a cookie in that person’s browser for that link only.",
  },
  {
    date: "2026-11-26",
    summary:
      "You can make share links on your Account page, so someone you choose can follow your search. For each one, we store who it is for, its dates, and a one-way hash of its passcode, never the passcode itself. Your data download lists each link’s label and dates, and deleting your account deletes your share links.",
  },
  {
    date: "2026-11-25",
    summary:
      "Each interview now has a title you write and a category (such as Recruiter or System Design) in place of its kind. Each existing interview kept its kind’s name as its title. We store the title as we do your other interview details: it is included in your data download, and deleted with the interview or your account.",
  },
  {
    date: "2026-11-23",
    summary:
      "You can also write prep notes on each interview, to get ready for it. We store what you write there as we do interview notes: it is included in your data download, and deleted with the interview or your account. When you close an application, we also store the date it ended (its closed date) and, if you write one, an outcome note: what the company said. Both are included in your data download, cleared when you reopen the application, and deleted with it or your account.",
  },
  {
    date: "2026-11-21",
    summary:
      "We send reports of errors in Bigfoot to Sentry, so we can fix them. A report names you only by a one-way hash of your Google account id, and leaves out your applications, email address, IP address, and cookies. Sentry keeps reports for up to 90 days.",
  },
  {
    date: "2026-11-16",
    summary:
      "You can create access tokens on your Account page, so your own scripts can read and change your applications. We store each token’s name and dates and a one-way hash of its secret, never the secret itself. You can also write interview notes on each interview: what they asked, how it went, and a takeaway for next time. We store what you write there, include it in your data download, and delete it with the interview or your account.",
  },
  {
    date: "2026-11-14",
    summary: "You can download a copy of your data yourself on your Account page, as CSV or JSON, instead of emailing us.",
  },
  {
    date: "2026-11-13",
    summary:
      "An application now holds a list of interviews, each with a kind and an optional date, and a status and outcome, instead of one previous and one next round. We store the same kind of information; we only describe it differently.",
  },
  {
    date: "2026-11-12",
    summary:
      "You can delete your account yourself on your Account page, instead of emailing us. We keep a record of each account deletion, without your Google account id.",
  },
  { date: "2026-11-11", summary: "First version." },
];

/**
 * The policy's retention periods depend on these, so changing a plan needs a PRIVACY_CHANGES entry.
 * Sources: https://vercel.com/docs/logs/runtime#limits, https://supabase.com/docs/guides/platform/backups
 */
export const HOSTING_PLANS = { vercel: "hobby", supabase: "pro" } as const;

const LOG_RETENTION = { hobby: "1 hour", pro: "1 day" } as const;
const BACKUP_RETENTION_DAYS = { pro: 7, team: 14 } as const;

/** How long Vercel keeps server logs, as the policy says it. */
export const SERVER_LOG_RETENTION = LOG_RETENTION[HOSTING_PLANS.vercel];

/** How many days each daily database backup is kept. */
export const BACKUP_DAYS = BACKUP_RETENTION_DAYS[HOSTING_PLANS.supabase];

/**
 * The longest Sentry keeps error reports on any plan: 30 days on Developer (free), 90 on Team and
 * Business, and so during a trial too (https://docs.sentry.io/security-legal-pii/security/data-retention-periods/).
 */
export const ERROR_REPORT_RETENTION_DAYS = 90;

/** Where job seekers send privacy questions and requests. */
export const PRIVACY_CONTACT_EMAIL = "wisamzaghal@gmail.com";

/** Parsed as UTC so the date never shifts with the server's time zone. */
export function formatPolicyDate(iso: string) {
  return utcLongDate(new Date(`${iso}T00:00:00Z`));
}
