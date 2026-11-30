/**
 * Job posting links: the one form the extension saves a link in, and how it knows two links are the
 * same posting.
 *
 * Greenhouse and Ashby posting links are rebuilt from their board and job id exactly as Bigfoot's
 * Add application saves them (`PostingLink.url` in api/app/postings.py), so a posting added from
 * either is found again from the other. A LinkedIn job is its /jobs/view/<id>/ link. Any other link
 * loses its tracking parameters and its fragment.
 */
import { linkedInJobLink } from './linkedin.js';

/** The longest job posting the API takes (ApplicationCreate.posting_url in api/openapi.json). */
export const POSTING_URL_LENGTH = 2048;

const TRACKING = /^(utm_|gh_src$|ref$|refId$|trackingId$|trk$|source$|src$|lever-source|lever-origin)/i;
const GREENHOUSE_HOSTS = new Set(['boards.greenhouse.io', 'job-boards.greenhouse.io']);
const TOKEN = /^[A-Za-z0-9_-]+$/;
/** An Ashby board is often a company's domain (BIG-296): tokens joined by single dots. */
const ASHBY_BOARD = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;

/** The address as a URL when it is http(s), else null. */
function httpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export function isHttpUrl(value) {
  return httpUrl(value) !== null;
}

/** A Greenhouse or Ashby posting's link, rebuilt from its board and job id, or null for any other. */
function boardLink(url) {
  const [board, ...rest] = url.pathname.split('/').filter(Boolean);
  if (GREENHOUSE_HOSTS.has(url.hostname) && rest.length === 2 && rest[0] === 'jobs' && TOKEN.test(board) && /^\d+$/.test(rest[1])) {
    return `https://job-boards.greenhouse.io/${board}/jobs/${rest[1]}`;
  }
  const [job, ...after] = rest;
  const ashbyPath = after.length === 0 || (after.length === 1 && after[0] === 'application');
  if (url.hostname === 'jobs.ashbyhq.com' && ashbyPath && ASHBY_BOARD.test(board || '') && TOKEN.test(job || '')) {
    return `https://jobs.ashbyhq.com/${board}/${job}`;
  }
  return null;
}

/** The link as the extension saves it, or '' when it isn't an http(s) address the API would take. */
export function canonicalPostingUrl(href) {
  const url = httpUrl(href);
  if (!url) return '';
  let link = boardLink(url) || linkedInJobLink(url.href);
  if (!link) {
    for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
    url.hash = '';
    link = url.href;
  }
  return link.length <= POSTING_URL_LENGTH ? link : '';
}

/** What two links to one posting share: the saved form, less `www.` and a trailing slash. */
function postingKey(href) {
  const url = httpUrl(canonicalPostingUrl(href));
  return url ? `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}${url.search}` : '';
}

export function samePosting(a, b) {
  const key = postingKey(a);
  return key !== '' && key === postingKey(b);
}
