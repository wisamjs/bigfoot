// @vitest-environment jsdom
// The popup end to end in jsdom: popup.html's body, Chrome's APIs and Bigfoot's API stubbed, popup.js run
// as Chrome runs it. application.test.js covers the rules; this covers the wiring.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const html = readFileSync(resolve(import.meta.dirname, '../src/popup.html'), 'utf8');
const API = 'https://bigfoot-api.vercel.app';
const TOKEN = `bigfoot_${'a'.repeat(43)}`;

/** Bigfoot's API: its applications, and every request the popup sent. Job boards answer from `boards`, by URL. */
function fakeApi(applications, boards = {}) {
  const requests = [];
  const fetch = vi.fn(async (url, { method = 'GET', body } = {}) => {
    if (!url.startsWith(API)) return boards[url] ? { ok: true, json: async () => boards[url] } : { ok: false, status: 404 };
    requests.push({ method, path: url.replace(API, ''), body: body && JSON.parse(body) });
    const json = method === 'GET' ? applications : { id: 'new-id', ...applications[0], ...JSON.parse(body) };
    return { ok: true, status: 200, json: async () => json };
  });
  return { fetch, requests };
}

/** Opens the popup on a tab whose page extract.js reads as `job`. */
async function openPopup({ job, applications = [], boards, token = TOKEN, url = 'https://careers.quill.example/em?utm_source=x', tabTitle = 'Careers' }) {
  const api = fakeApi(applications, boards);
  vi.stubGlobal('fetch', api.fetch);
  vi.stubGlobal('chrome', {
    storage: { local: { get: async () => ({ token }), set: vi.fn(async () => {}) } },
    tabs: { query: async () => [{ id: 1, url, title: tabTitle }] },
    scripting: { executeScript: async () => [{ result: { posting_url: url, source: 'json-ld', ...job } }] },
    runtime: { openOptionsPage: vi.fn() },
  });
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));
  vi.resetModules();
  await import('../src/popup.js');
  return api;
}

const $ = (id) => document.getElementById(id);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 30, 12));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the popup', () => {
  it('asks for an access token first', async () => {
    await openPopup({ job: {}, token: '' });
    await vi.waitFor(() => expect($('setup').hidden).toBe(false));
    expect($('form').hidden).toBe(true);
  });

  it('fills the form from the page and adds the application, applied today, with its cleaned job posting', async () => {
    const api = await openPopup({ job: { company: 'Quill', title: 'Engineering Manager' } });
    await vi.waitFor(() => expect($('form').hidden).toBe(false));
    expect($('company').value).toBe('Quill');
    expect($('company').maxLength).toBe(200);
    expect(document.activeElement).toBe($('submit'));

    $('form').requestSubmit();
    await vi.waitFor(() => expect($('done').hidden).toBe(false));
    expect(api.requests.at(-1)).toEqual({
      method: 'POST',
      path: '/applications',
      body: { company: 'Quill', title: 'Engineering Manager', applied_on: '2026-11-30', posting_url: 'https://careers.quill.example/em' },
    });
    expect($('message').textContent).toContain('Added to your applications');
  });

  it('shortlists it when the answer is No', async () => {
    const api = await openPopup({ job: { company: 'Quill', title: 'Engineering Manager' } });
    await vi.waitFor(() => expect($('form').hidden).toBe(false));
    $('applied').querySelector('[data-value="shortlist"]').click();
    expect($('submit').textContent).toBe('Add to shortlist');

    $('form').requestSubmit();
    await vi.waitFor(() => expect($('done').hidden).toBe(false));
    expect(api.requests.at(-1).body).toMatchObject({ status: 'shortlisted' });
    expect(api.requests.at(-1).body).not.toHaveProperty('applied_on');
  });

  it('says a Greenhouse job is already in Bigfoot, and updates it, marking a Shortlisted one applied', async () => {
    const shortlisted = {
      id: 'app-1',
      company: 'Lumen Labs',
      title: 'Backend Engineer',
      status: 'shortlisted',
      applied_on: null,
      posting_url: 'https://job-boards.greenhouse.io/lumenlabs/jobs/123',
    };
    const api = await openPopup({
      job: { company: 'Lumen', title: 'Backend' },
      applications: [shortlisted],
      url: 'https://boards.greenhouse.io/lumenlabs/jobs/123?gh_src=x',
    });
    await vi.waitFor(() => expect($('message').textContent).toContain('Already in Bigfoot'));
    expect($('submit').textContent).toBe('Update application');

    $('form').requestSubmit();
    await vi.waitFor(() => expect($('done').hidden).toBe(false));
    expect(api.requests.at(-1)).toMatchObject({
      method: 'PATCH',
      path: '/applications/app-1',
      body: { company: 'Lumen', title: 'Backend', status: 'in_progress', applied_on: '2026-11-30' },
    });
    expect($('message').textContent).toContain('Marked applied and updated');
  });

  it('saves a LinkedIn job with the company’s own posting, found on its Greenhouse board', async () => {
    const api = await openPopup({
      job: {},
      url: 'https://www.linkedin.com/jobs/view/staff-engineer-at-acme-4099999999/',
      tabTitle: 'Staff Engineer | Acme | LinkedIn',
      boards: {
        'https://boards-api.greenhouse.io/v1/boards/acme/jobs': {
          jobs: [{ title: 'Staff Engineer', absolute_url: 'https://boards.greenhouse.io/acme/jobs/7', location: { name: 'Remote' } }],
        },
      },
    });
    await vi.waitFor(() => expect($('posting').textContent).toContain('Found on Greenhouse · Remote'));

    $('form').requestSubmit();
    await vi.waitFor(() => expect($('done').hidden).toBe(false));
    expect(api.requests.at(-1).body).toMatchObject({ company: 'Acme', posting_url: 'https://job-boards.greenhouse.io/acme/jobs/7' });
  });

  it('names the missing fields instead of sending', async () => {
    const api = await openPopup({ job: { company: '', title: '' } });
    await vi.waitFor(() => expect($('form').hidden).toBe(false));
    expect(document.activeElement).toBe($('company'));

    $('form').requestSubmit();
    expect($('message').textContent).toBe('Add the company and title.');
    expect(api.requests.filter((r) => r.method !== 'GET')).toEqual([]);
  });
});
