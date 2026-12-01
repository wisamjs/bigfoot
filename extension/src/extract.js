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
    (text || "")
      .replace(/\s+/g, " ")
      .replace(/^[\s|·•\-–—]+|[\s|·•\-–—]+$/g, "")
      .trim();

  const text = (...selectors) => {
    for (const selector of selectors) {
      for (const el of doc.querySelectorAll(selector)) {
        const value = clean(el.textContent);
        if (value) return value;
      }
    }
    return "";
  };

  const meta = (...names) => {
    for (const name of names) {
      const el = doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
      const value = clean(el && el.getAttribute("content"));
      if (value) return value;
    }
    return "";
  };

  // The tab's address, and the page's own for the posting: its canonical link, or the tab's. The
  // popup puts it in the form Bigfoot saves (posting-url.js), which this function can't import.
  const parse = () => {
    try {
      return new URL(href);
    } catch {
      return null;
    }
  };
  const address = (url) => {
    const canonical = doc.querySelector('link[rel="canonical"]')?.href ?? "";
    return {
      host: url?.hostname ?? "",
      parts: (url?.pathname ?? "").split("/").filter(Boolean),
      pageUrl: /^https?:/i.test(canonical) ? canonical : (url?.href ?? ""),
    };
  };
  const { host, parts, pageUrl } = address(parse());

  const result = { company: "", title: "", posting_url: pageUrl, source: "page" };
  const fill = (fields, source) => {
    let used = false;
    for (const key of ["company", "title"]) {
      if (!result[key] && fields[key]) {
        result[key] = fields[key];
        used = true;
      }
    }
    if (used && result.source === "page") result.source = source;
  };

  // JSON-LD JobPosting, possibly nested in an @graph or an array.
  const jsonLdJob = () => {
    const postings = [];
    const collect = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach(collect);
      const type = node["@type"];
      if (type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting"))) postings.push(node);
      if (node["@graph"]) collect(node["@graph"]);
    };
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        collect(JSON.parse(script.textContent));
      } catch {
        // A malformed block on someone else's page isn't ours to fix.
      }
    }
    const [job] = postings;
    if (!job) return {};
    const org = job.hiringOrganization;
    return { title: clean(job.title), company: clean(typeof org === "string" ? org : org?.name) };
  };
  fill(jsonLdJob(), "json-ld");

  // ATS layouts without (or with partial) JSON-LD.
  const pathPart = (i) => decodeURIComponent(parts[i] ?? "");
  const fromSlug = (slug) => clean(slug.replace(/[-_]+/g, " ")).replace(/\b\w/g, (c) => c.toUpperCase());
  // Each layout: its host, and how to read its title and company.
  const layouts = [
    {
      host: /greenhouse\.io$/,
      source: "greenhouse",
      read: () => ({
        title: text(".job__title h1", ".app-title", "h1"),
        company: text(".company-name").replace(/^at\s+/i, "") || fromSlug(pathPart(0)),
      }),
    },
    { host: /lever\.co$/, source: "lever", read: () => ({ title: text(".posting-headline h2", "h2"), company: fromSlug(pathPart(0)) }) },
    // jobs.gem.com/<company>/<job>: no JSON-LD, the title is the page's.
    { host: /(^|\.)gem\.com$/, source: "gem", read: () => ({ title: text("h1") || meta("og:title"), company: fromSlug(pathPart(0)) }) },
    { host: /ashbyhq\.com$/, source: "ashby", read: () => ({ title: text("h1"), company: fromSlug(pathPart(0)) }) },
    {
      host: /myworkdayjobs\.com$/,
      source: "workday",
      read: () => ({ title: text('[data-automation-id="jobPostingHeader"]', "h2", "h1"), company: fromSlug(host.split(".")[0]) }),
    },
  ];
  const layout = layouts.find((candidate) => candidate.host.test(host));
  if (layout) fill(layout.read(), layout.source);

  // Last resort: Open Graph and the page title, "Title at Company" or "Title - Company".
  const pageTitleJob = () => {
    const pageTitle = meta("og:title", "twitter:title") || clean(doc.title);
    const split =
      pageTitle.match(/^(.+?)\s+(?:at|@)\s+(.+?)(?:\s+[|\-–—]\s+.*)?$/i) ||
      pageTitle.match(/^(.+?)\s+[|\-–—]\s+(.+?)(?:\s+[|\-–—]\s+.*)?$/);
    return split ? { title: clean(split[1]), company: clean(split[2]) } : { title: pageTitle, company: meta("og:site_name") };
  };
  fill(pageTitleJob(), "page");
  return result;
}
