/**
 * LinkedIn's User Agreement (section 8.2) bars add-ons that scrape or copy data from its pages, so
 * the extension never runs code in a LinkedIn page: it reads only the tab's address and title.
 */

export function isLinkedIn(href) {
  try {
    return /(^|\.)linkedin\.com$/.test(new URL(href).hostname);
  } catch {
    return false;
  }
}

/**
 * A LinkedIn job's own link, https://www.linkedin.com/jobs/view/<id>/, from any LinkedIn address that
 * names one: ?currentJobId= in search and collections, or /jobs/view/<slug->?<id> on its own page.
 * '' for anything else.
 */
export function linkedInJobLink(href) {
  if (!isLinkedIn(href)) return "";
  const url = new URL(href);
  const id = url.searchParams.get("currentJobId") || (url.pathname.match(/\/jobs\/view\/(?:[^/]*?-)?(\d+)/) || [])[1];
  return id ? `https://www.linkedin.com/jobs/view/${id}/` : "";
}

/**
 * @param {string} href the tab's address
 * @param {string} tabTitle the tab's title
 * @returns {{ company: string, title: string, posting_url: string, source: 'linkedin', hint: string }}
 */
export function fromLinkedInTab(href, tabTitle = "") {
  const url = new URL(href);
  const result = {
    company: "",
    title: "",
    posting_url: linkedInJobLink(href),
    source: "linkedin",
    hint: "",
  };

  // "(3) " is LinkedIn's unread notification count.
  const title = (tabTitle || "").replace(/^\(\d+\+?\)\s*/, "").trim();
  const onJobPage = /\/jobs\/view\//.test(url.pathname);
  const hiring = title.match(/^(.+?) hiring (.+?)(?: in .+?)? \| LinkedIn$/);
  const parts = title.split(" | ").map((p) => p.trim());
  if (hiring) {
    result.company = hiring[1];
    result.title = hiring[2];
  } else if (onJobPage && parts.length >= 3 && parts.at(-1) === "LinkedIn") {
    // Counted from the end, since a job's own title can hold the same separator.
    result.company = parts.at(-2);
    result.title = parts.slice(0, -2).join(" | ");
  }

  if (!result.posting_url) {
    result.hint = "Open a LinkedIn job to add it, or fill in the details yourself.";
  } else if (!result.title || !result.company) {
    result.hint = "To fill these in for you, open the job on its own page (click its title), then try again.";
  }
  return result;
}
