/**
 * Finds a LinkedIn job on the company's own board, whose link outlives LinkedIn's closed post.
 * Greenhouse, Ashby, and Gem serve open jobs through keyless APIs that allow any origin, so this
 * needs no permission; the board name is guessed from the LinkedIn name, and a wrong guess is a 404.
 */

import { isHttpUrl } from "./posting-url.js";

/** Greenhouse's job fields, which Gem's copy. */
const greenhousePosting = (job) => ({ title: job.title, url: job.absolute_url, location: job.location?.name || "" });

/**
 * The job boards, in the order they are asked: where a board's jobs are, how to find them in its
 * answer, and how to read one as a posting. Adding a board is one entry here.
 */
const BOARDS = [
  {
    ats: "Greenhouse",
    url: (slug) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`,
    jobs: (data) => data?.jobs || [],
    posting: greenhousePosting,
  },
  {
    ats: "Ashby",
    url: (slug) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`,
    jobs: (data) => (data?.jobs || []).filter((job) => job.isListed !== false),
    posting: (job) => ({ title: job.title, url: job.jobUrl, location: [job.location, job.workplaceType].filter(Boolean).join(" · ") }),
  },
  {
    // Gem's board is a bare array.
    ats: "Gem",
    url: (slug) => `https://api.gem.com/job_board/v0/${encodeURIComponent(slug)}/job_posts/`,
    jobs: (data) => (Array.isArray(data) ? data : []),
    posting: greenhousePosting,
  },
];
const TIMEOUT_MS = 8000;
const MAX_CHOICES = 5;
/** How alike two titles' words must be to offer one as a choice; punctuation alone doesn't count. */
const NEAR = 0.75;

const SUFFIXES =
  /\b(inc|incorporated|llc|ltd|limited|corp|corporation|co|company|technologies|technology|labs|hq|group|holdings|platforms?)\b\.?/g;

/** Board names to try for a company, most likely first. */
export function boardNames(company) {
  const base = (company || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/\.(com|io|ai|co|app)\b/g, "");
  const names = new Set();
  for (const form of [base, base.replace(SUFFIXES, " ")]) {
    const words = form
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
    if (!words.length) continue;
    names.add(words.join(""));
    names.add(words.join("-"));
    if (words.length > 1 && words.at(-1) === "ai") names.add(words.slice(0, -1).join(""));
  }
  return [...names].slice(0, 6);
}

const EXPAND = {
  sr: "senior",
  jr: "junior",
  eng: "engineer",
  engr: "engineer",
  mgr: "manager",
  swe: "software engineer",
  ii: "2",
  iii: "3",
  iv: "4",
};
const IGNORE = new Set(["the", "a", "an", "of", "for", "and", "remote", "hybrid"]);

/** A title's words, lower case, with common abbreviations spelled out. */
function titleWords(title) {
  return (title || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .split(" ")
    .flatMap((w) => (EXPAND[w] || w).split(" "))
    .filter((w) => w && !IGNORE.has(w));
}

/** 1 when two titles have the same words in any order, down to 0 when they share none. */
export function titleScore(a, b) {
  const A = new Set(titleWords(a));
  const B = new Set(titleWords(b));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const w of A) if (B.has(w)) common++;
  return (2 * common) / (A.size + B.size);
}

async function getJson(url, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    return response.ok ? await response.json() : null;
  } catch {
    // Not on that board, offline, or too slow: the LinkedIn link stays.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Every listed job on one board, or [] when the company has no board by that name. */
async function boardJobs(board, slug, fetchImpl) {
  const data = await getJson(board.url(slug), fetchImpl);
  return board.jobs(data).map((job) => ({ ...board.posting(job), ats: board.ats }));
}

/**
 * `found` is the exact title, else `choices` are close titles or locations, as LinkedIn may shorten one.
 * @returns {Promise<{ found: Posting | null, choices: Posting[] }>}
 * @typedef {{ title: string, url: string, location: string, ats: string }} Posting
 */
export async function findPostings(company, title, { fetch: fetchImpl = fetch } = {}) {
  const none = { found: null, choices: [] };
  if (!company || !title) return none;

  const boards = await Promise.all(boardNames(company).flatMap((slug) => BOARDS.map((board) => boardJobs(board, slug, fetchImpl))));
  const seen = new Set();
  const ranked = boards
    .flat()
    .filter((job) => isHttpUrl(job.url) && !seen.has(job.url) && seen.add(job.url))
    .map((posting) => ({ posting, score: titleScore(title, posting.title) }))
    .filter(({ score }) => score >= NEAR)
    .sort((a, b) => b.score - a.score);

  const exact = ranked.filter(({ score }) => score === 1);
  if (exact.length === 1) return { found: exact[0].posting, choices: [] };
  return { found: null, choices: (exact.length ? exact : ranked).slice(0, MAX_CHOICES).map(({ posting }) => posting) };
}
