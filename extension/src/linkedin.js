/**
 * LinkedIn jobs, read only from what Chrome tells the extension about the tab: its address and title.
 *
 * LinkedIn's User Agreement (section 8.2) bars browser plugins and add-ons that scrape or copy data
 * from its pages, so the extension never runs code in a LinkedIn page. A job's own page is titled
 * "Staff Engineer | Acme Corp | LinkedIn", or "Acme Corp hiring Staff Engineer in Toronto, ON |
 * LinkedIn" when signed out, which gives the title and company.
 */

export function isLinkedIn(href) {
  try {
    return /(^|\.)linkedin\.com$/.test(new URL(href).hostname);
  } catch {
    return false;
  }
}

/** The job's id: ?currentJobId= in search and collections, or /jobs/view/<slug->?<id> on its own page. */
function jobId(url) {
  return url.searchParams.get('currentJobId') || (url.pathname.match(/\/jobs\/view\/(?:[^/]*?-)?(\d+)/) || [])[1] || '';
}

/**
 * @param {string} href the tab's address
 * @param {string} tabTitle the tab's title
 * @returns {{ company: string, title: string, posting_url: string, source: 'linkedin', hint: string }}
 */
export function fromLinkedInTab(href, tabTitle = '') {
  const url = new URL(href);
  const id = jobId(url);
  const result = {
    company: '',
    title: '',
    posting_url: id ? `https://www.linkedin.com/jobs/view/${id}/` : '',
    source: 'linkedin',
    hint: '',
  };

  // "(3) " is LinkedIn's unread notification count.
  const title = (tabTitle || '').replace(/^\(\d+\+?\)\s*/, '').trim();
  const onJobPage = /\/jobs\/view\//.test(url.pathname);
  const hiring = title.match(/^(.+?) hiring (.+?)(?: in .+?)? \| LinkedIn$/);
  const parts = title.split(' | ').map((p) => p.trim());
  if (hiring) {
    result.company = hiring[1];
    result.title = hiring[2];
  } else if (onJobPage && parts.length >= 3 && parts.at(-1) === 'LinkedIn') {
    // Counted from the end: a job's own title can hold " | " too ("Engineering Manager | Canada | Remote").
    result.company = parts.at(-2);
    result.title = parts.slice(0, -2).join(' | ');
  }
  result.company = result.company.slice(0, 200);
  result.title = result.title.slice(0, 200);

  if (!result.posting_url) {
    result.hint = 'Open a LinkedIn job to add it, or fill in the details yourself.';
  } else if (!result.title || !result.company) {
    result.hint = 'To fill these in for you, open the job on its own page (click its title), then try again.';
  }
  return result;
}
