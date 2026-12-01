/**
 * Job posting links: the one form the extension saves a link in, and how it knows two links are the
 * same posting.
 *
 * Greenhouse and Ashby posting links are rebuilt from their board and job id exactly as Bigfoot's
 * Add application saves them (`PostingLink.url` in api/app/postings.py), so a posting added from
 * either is found again from the other. A LinkedIn job is its /jobs/view/<id>/ link. Any other link
 * loses its tracking parameters and its fragment.
 */
import { linkedInJobLink } from "./linkedin.js";

/** The longest job posting the API takes (ApplicationCreate.posting_url in api/openapi.json). */
export const POSTING_URL_LENGTH = 2048;

const TRACKING = /^(utm_|gh_src$|ref$|refId$|trackingId$|trk$|source$|src$|lever-source|lever-origin)/i;
const GREENHOUSE_HOSTS = new Set(["boards.greenhouse.io", "job-boards.greenhouse.io"]);
const TOKEN = /^[A-Za-z0-9_-]+$/;
/** An Ashby board is often a company's domain (BIG-296): tokens joined by single dots. */
const ASHBY_BOARD = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;

/** The address as a URL when it is http(s), else null. */
function httpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function isHttpUrl(value) {
  return httpUrl(value) !== null;
}

/** A Greenhouse posting's link from /<board>/jobs/<id>, or null. */
function greenhouseLink(url) {
  const [board, jobs, id, ...after] = url.pathname.split("/").filter(Boolean);
  const valid = GREENHOUSE_HOSTS.has(url.hostname) && jobs === "jobs" && after.length === 0 && TOKEN.test(board) && /^\d+$/.test(id ?? "");
  return valid ? `https://job-boards.greenhouse.io/${board}/jobs/${id}` : null;
}

/** An Ashby posting's link from /<board>/<job>, or its /application page, or null. */
function ashbyLink(url) {
  const [board, job, ...after] = url.pathname.split("/").filter(Boolean);
  const path = after.length === 0 || (after.length === 1 && after[0] === "application");
  const valid = url.hostname === "jobs.ashbyhq.com" && path && ASHBY_BOARD.test(board ?? "") && TOKEN.test(job ?? "");
  return valid ? `https://jobs.ashbyhq.com/${board}/${job}` : null;
}

/** The link as the extension saves it, or '' when it isn't an http(s) address the API would take. */
export function canonicalPostingUrl(href) {
  const url = httpUrl(href);
  if (!url) return "";
  let link = greenhouseLink(url) || ashbyLink(url) || linkedInJobLink(url.href);
  if (!link) {
    for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
    url.hash = "";
    link = url.href;
  }
  return link.length <= POSTING_URL_LENGTH ? link : "";
}

/** What two links to one posting share: the saved form, less `www.` and a trailing slash. */
function postingKey(href) {
  const url = httpUrl(canonicalPostingUrl(href));
  return url ? `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}${url.search}` : "";
}

export function samePosting(a, b) {
  const key = postingKey(a);
  return key !== "" && key === postingKey(b);
}
