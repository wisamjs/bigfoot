/**
 * Bigfoot's API, called with an access token (docs/adr/0003 in the Bigfoot repo). The extension's
 * host permission for the API lets the popup call it without CORS.
 */

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** FastAPI's error bodies: { detail: "…" }, or { detail: [{ loc, msg }] } for a 422 from validation. */
function messageFrom(status, body) {
  const detail = body && body.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.filter((p) => p !== 'body').join('.') : '';
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join('\n');
  }
  if (status === 401) return 'Bigfoot didn’t accept the access token.';
  if (status === 429) return 'Too many requests. Wait a minute and try again.';
  return `Bigfoot answered ${status}.`;
}

export function createClient({ apiUrl, token }) {
  async function request(method, path, body) {
    let response;
    try {
      response = await fetch(`${apiUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, `Couldn’t reach Bigfoot at ${apiUrl}.`);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      let message = messageFrom(response.status, data);
      if (response.status === 401) message += ' Check it in the extension’s settings: it may be revoked or expired.';
      throw new ApiError(response.status, message);
    }
    return data;
  }

  return {
    listApplications: () => request('GET', '/applications'),
    createApplication: (application) => request('POST', '/applications', application),
    updateApplication: (id, changes) => request('PATCH', `/applications/${encodeURIComponent(id)}`, changes),
    listPostings: () => request('GET', '/postings'),
    createPosting: (posting) => request('POST', '/postings', posting),
    updatePosting: (id, changes) => request('PATCH', `/postings/${encodeURIComponent(id)}`, changes),
    /** Mark applied (GLOSSARY.md, posting): the posting becomes an In progress application with the same id. */
    markApplied: (id, applied_on) => request('POST', `/postings/${encodeURIComponent(id)}/apply`, { applied_on }),
  };
}
