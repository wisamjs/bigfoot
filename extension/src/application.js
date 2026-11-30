/**
 * What the popup sends Bigfoot, as plain functions of what the job seeker answered: no DOM, no
 * Chrome, so the tests cover every rule. Statuses and fields are the API's (api/openapi.json,
 * test/contract.test.js); Shortlisted and In progress are Bigfoot's GLOSSARY.md "status".
 */
import { canonicalPostingUrl, samePosting } from './posting-url.js';

/** The longest company and title the API takes (ApplicationCreate in api/openapi.json). */
export const FIELD_LENGTH = 200;

/** Today in the job seeker's time zone, as YYYY-MM-DD. */
export function today(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** A job read from the tab (extract.js, linkedin.js), made ready for the form: its company and title clipped, its link as Bigfoot saves it. */
export function cleanJob(job) {
  return {
    ...job,
    company: (job.company || '').slice(0, FIELD_LENGTH),
    title: (job.title || '').slice(0, FIELD_LENGTH),
    posting_url: canonicalPostingUrl(job.posting_url),
  };
}

/** The fields the API requires that are empty, in the form's order. */
export function missingFields({ company, title }) {
  return Object.entries({ company, title })
    .filter(([, value]) => !value)
    .map(([name]) => name);
}

/** The job posting, when there is one, as the API takes it. */
function withPosting(fields, postingUrl) {
  const posting_url = canonicalPostingUrl(postingUrl);
  return posting_url ? { ...fields, posting_url } : fields;
}

/**
 * A new application: Shortlisted with no applied date, or In progress, applied today. The job
 * posting goes with it unseen: it is how the next visit knows the job is already in Bigfoot.
 */
export function newApplication({ company, title, postingUrl, shortlist, on }) {
  const status = shortlist ? { status: 'shortlisted' } : { applied_on: on };
  return withPosting({ company, title, ...status }, postingUrl);
}

/**
 * The changes that update an application already in Bigfoot with this posting: its company, title,
 * and job posting are overwritten. A Shortlisted one is also marked applied, since the answer was
 * Yes; an applied one keeps its status, so a Done one isn't reopened.
 */
export function applicationUpdate(existing, { company, title, postingUrl, on }) {
  const applied = existing.status === 'shortlisted' ? { status: 'in_progress', applied_on: on } : {};
  return withPosting({ company, title, ...applied }, postingUrl);
}

const words = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** An application already in Bigfoot for this posting: the same job posting, or the same company and title. */
export function findExisting(applications, { posting_url, company, title }) {
  const sameRole = (a) => company && title && words(a.company) === words(company) && words(a.title) === words(title);
  return applications.find((a) => samePosting(a.posting_url, posting_url)) || applications.find(sameRole) || null;
}
