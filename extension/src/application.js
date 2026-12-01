/**
 * What the popup sends Bigfoot, as plain functions of what the job seeker answered: no DOM, no
 * Chrome, so the tests cover every rule. Fields are the API's (api/openapi.json,
 * contract.test.js); application and posting are Bigfoot's GLOSSARY.md terms.
 */
import { canonicalPostingUrl, samePosting } from "./posting-url.js";

/** The longest company and title the API takes (ApplicationCreate and PostingCreate in api/openapi.json). */
export const FIELD_LENGTH = 200;

/** Today in the job seeker's time zone, as YYYY-MM-DD. */
export function today(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** A job read from the tab (extract.js, linkedin.js), made ready for the form: its company and title clipped, its link as Bigfoot saves it. */
export function cleanJob(job) {
  return {
    ...job,
    company: (job.company || "").slice(0, FIELD_LENGTH),
    title: (job.title || "").slice(0, FIELD_LENGTH),
    posting_url: canonicalPostingUrl(job.posting_url),
  };
}

/** The fields the API requires that are empty, in the form's order. */
export function missingFields({ company, title }) {
  return Object.entries({ company, title })
    .filter(([, value]) => !value)
    .map(([name]) => name);
}

/**
 * The job's company, title, and posting link, when there is one, as the API takes them. This is a
 * new posting, and the changes that update an application or posting already in Bigfoot: an
 * application keeps its status and applied date, so a Done one isn't reopened. The posting link
 * goes with it unseen: it is how the next visit knows the job is already in Bigfoot.
 */
export function jobDetails({ company, title, postingUrl }) {
  const posting_url = canonicalPostingUrl(postingUrl);
  return posting_url ? { company, title, posting_url } : { company, title };
}

/** A new application: In progress, applied today. */
export function newApplication(answer) {
  return { ...jobDetails(answer), applied_on: answer.on };
}

const words = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * An application or posting already in Bigfoot for this job: the same posting link, or the same
 * company and title.
 */
export function findExisting(saved, { posting_url, company, title }) {
  const sameRole = (a) => company && title && words(a.company) === words(company) && words(a.title) === words(title);
  return saved.find((a) => samePosting(a.posting_url, posting_url)) || saved.find(sameRole) || null;
}
