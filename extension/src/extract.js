/**
 * Reads the job posting on the page into the fields of a new application.
 *
 * The popup runs this in the page with chrome.scripting.executeScript({ func: extractJob }), which
 * sends the function's source, not its closure: everything it uses must be defined inside it.
 *
 * Never run on LinkedIn: its User Agreement bars browser add-ons that copy data from its pages, so
 * LinkedIn jobs are read from the tab's address and title instead (linkedin.js).
 *
 * Sources, best first: a JobPosting in JSON-LD (Greenhouse, Lever, Ashby, Workday, SmartRecruiters,
 * and most careers pages carry one), a few ATS layouts (Gem among them), then the page's title and Open Graph tags.
 * Every field may come back empty; the job seeker fills in the rest.
 *
 * @param {Document} [doc]
 * @param {string} [href]
 * @returns {{ company: string, title: string, posting_url: string, source: string }}
 */
export function extractJob(doc = document, href = location.href) {
  const clean = (text) =>
    (text || '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s|·•\-–—]+|[\s|·•\-–—]+$/g, '')
      .trim();

  const text = (...selectors) => {
    for (const selector of selectors) {
      for (const el of doc.querySelectorAll(selector)) {
        const value = clean(el.textContent);
        if (value) return value;
      }
    }
    return '';
  };

  const meta = (...names) => {
    for (const name of names) {
      const el = doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
      const value = clean(el && el.getAttribute('content'));
      if (value) return value;
    }
    return '';
  };

  let url;
  try {
    url = new URL(href);
  } catch {
    url = null;
  }

  /** The posting's address without tracking parameters. */
  const postingUrl = () => {
    if (!url) return '';
    const canonical = doc.querySelector('link[rel="canonical"]');
    const base = canonical && /^https?:/i.test(canonical.href || '') ? new URL(canonical.href) : new URL(url.href);
    for (const key of [...base.searchParams.keys()]) {
      if (/^(utm_|gh_src$|ref$|refId$|trackingId$|source$|src$|lever-source|lever-origin)/i.test(key)) {
        base.searchParams.delete(key);
      }
    }
    base.hash = '';
    return base.href;
  };

  const result = { company: '', title: '', posting_url: postingUrl(), source: 'page' };
  const fill = (fields, source) => {
    let used = false;
    for (const key of ['company', 'title']) {
      if (!result[key] && fields[key]) {
        result[key] = fields[key];
        used = true;
      }
    }
    if (used && result.source === 'page') result.source = source;
  };

  // JSON-LD JobPosting, possibly nested in an @graph or an array.
  const postings = [];
  const collect = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(collect);
    const type = node['@type'];
    if (type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'))) postings.push(node);
    if (node['@graph']) collect(node['@graph']);
  };
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      collect(JSON.parse(script.textContent));
    } catch {
      // A malformed block on someone else's page isn't ours to fix.
    }
  }
  if (postings.length) {
    const job = postings[0];
    const org = job.hiringOrganization;
    const company = clean(typeof org === 'string' ? org : org && org.name);
    fill({ title: clean(job.title), company }, 'json-ld');
  }

  // ATS layouts without (or with partial) JSON-LD.
  const host = url ? url.hostname : '';
  const pathPart = (i) => (url ? decodeURIComponent(url.pathname.split('/').filter(Boolean)[i] || '') : '');
  const fromSlug = (slug) => clean(slug.replace(/[-_]+/g, ' ')).replace(/\b\w/g, (c) => c.toUpperCase());
  if (/greenhouse\.io$/.test(host)) {
    fill(
      {
        title: text('.job__title h1', '.app-title', 'h1'),
        company: text('.company-name').replace(/^at\s+/i, '') || fromSlug(pathPart(0)),
      },
      'greenhouse',
    );
  } else if (/lever\.co$/.test(host)) {
    fill(
      {
        title: text('.posting-headline h2', 'h2'),
        company: fromSlug(pathPart(0)),
      },
      'lever',
    );
  } else if (/(^|\.)gem\.com$/.test(host)) {
    // jobs.gem.com/<company>/<job>: no JSON-LD, the title is the page's.
    fill({ title: text('h1') || meta('og:title'), company: fromSlug(pathPart(0)) }, 'gem');
  } else if (/ashbyhq\.com$/.test(host)) {
    fill({ title: text('h1'), company: fromSlug(pathPart(0)) }, 'ashby');
  } else if (/myworkdayjobs\.com$/.test(host)) {
    fill(
      {
        title: text('[data-automation-id="jobPostingHeader"]', 'h2', 'h1'),
        company: fromSlug(host.split('.')[0]),
      },
      'workday',
    );
  }

  // Last resort: Open Graph and the page title, "Title at Company" or "Title - Company".
  const pageTitle = meta('og:title', 'twitter:title') || clean(doc.title);
  const split = pageTitle.match(/^(.+?)\s+(?:at|@)\s+(.+?)(?:\s+[|\-–—]\s+.*)?$/i) || pageTitle.match(/^(.+?)\s+[|\-–—]\s+(.+?)(?:\s+[|\-–—]\s+.*)?$/);
  fill(
    {
      title: split ? clean(split[1]) : '',
      company: split ? clean(split[2]) : meta('og:site_name'),
    },
    'page',
  );
  if (!result.title) result.title = pageTitle;

  result.company = result.company.slice(0, 200);
  result.title = result.title.slice(0, 200);
  return result;
}
