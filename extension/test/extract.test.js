// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { findExisting } from '../src/api.js';
import { extractJob as imported } from '../src/extract.js';
import { fromLinkedInTab, isLinkedIn } from '../src/linkedin.js';

// chrome.scripting sends the function's source, so test the function rebuilt from its source: it
// fails here if it reaches for anything outside itself.
const extractJob = new Function(`return ${imported.toString()}`)();

const page = (html, url) => {
  const { document } = new JSDOM(html, { url }).window;
  return extractJob(document, url);
};

describe('extractJob', () => {
  it('reads a JobPosting from JSON-LD, nested in an @graph', () => {
    const ld = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage' },
        {
          '@type': 'JobPosting',
          title: 'Product Designer',
          hiringOrganization: { '@type': 'Organization', name: 'Maple Health' },
          jobLocationType: 'TELECOMMUTE',
          baseSalary: { currency: 'CAD', value: { minValue: 110000, maxValue: 130000, unitText: 'YEAR' } },
        },
      ],
    };
    const job = page(
      `<title>Careers</title><script type="application/ld+json">${JSON.stringify(ld)}</script>`,
      'https://careers.maple.example/jobs/42?utm_source=linkedin&team=design',
    );
    expect(job).toMatchObject({
      company: 'Maple Health',
      title: 'Product Designer',
      posting_url: 'https://careers.maple.example/jobs/42?team=design',
      source: 'json-ld',
    });
  });

  it('reads a Greenhouse board without JSON-LD', () => {
    const job = page(
      `<h1 class="app-title">Backend Engineer</h1><span class="company-name">at Lumen Labs</span>
       <div class="location">Toronto, ON (On-site)</div>`,
      'https://boards.greenhouse.io/lumenlabs/jobs/123?gh_src=abc',
    );
    expect(job).toMatchObject({
      company: 'Lumen Labs',
      title: 'Backend Engineer',
      posting_url: 'https://boards.greenhouse.io/lumenlabs/jobs/123',
    });
  });

  it('reads a Gem posting, taking the company from the path', () => {
    const job = page(
      `<title>Engineering Lead Manager, Exchange Platform (Real-Time Inference)</title>
       <meta property="og:title" content="Engineering Lead Manager, Exchange Platform (Real-Time Inference)">`,
      'https://jobs.gem.com/index-exchange/am9icG9zdDr1SCVoiuxHsX-6fKl-88wL',
    );
    expect(job).toMatchObject({
      company: 'Index Exchange',
      title: 'Engineering Lead Manager, Exchange Platform (Real-Time Inference)',
      posting_url: 'https://jobs.gem.com/index-exchange/am9icG9zdDr1SCVoiuxHsX-6fKl-88wL',
      source: 'gem',
    });
  });

  it('reads a Lever posting, taking the company from the path', () => {
    const job = page(
      `<div class="posting-headline"><h2>Data Engineer</h2></div><div class="posting-categories">Remote</div>`,
      'https://jobs.lever.co/blue-harbor/abc-123',
    );
    expect(job).toMatchObject({ company: 'Blue Harbor', title: 'Data Engineer' });
  });

  it('splits "Title at Company" from Open Graph on any other page', () => {
    const job = page(
      `<meta property="og:title" content="Engineering Manager at Quill | Careers">`,
      'https://quill.example/careers/em',
    );
    expect(job).toMatchObject({ company: 'Quill', title: 'Engineering Manager', source: 'page' });
  });
});

describe('fromLinkedInTab', () => {
  it('reads the title and company from a job page title, dropping the notification count', () => {
    expect(
      fromLinkedInTab(
        'https://www.linkedin.com/jobs/view/staff-engineer-at-acme-corp-4099999999?trk=abc',
        '(3) Staff Engineer | Acme Corp | LinkedIn',
      ),
    ).toEqual({
      company: 'Acme Corp',
      title: 'Staff Engineer',
      posting_url: 'https://www.linkedin.com/jobs/view/4099999999/',
      source: 'linkedin',
      hint: '',
    });
  });

  it('takes the company from the end when the job title holds " | " itself', () => {
    expect(
      fromLinkedInTab(
        'https://www.linkedin.com/jobs/view/4489787636/',
        'Engineering Manager - Grafana Productivity | Canada | Remote | Grafana Labs | LinkedIn',
      ),
    ).toMatchObject({ company: 'Grafana Labs', title: 'Engineering Manager - Grafana Productivity | Canada | Remote' });
  });

  it('reads the signed-out "Company hiring Title in City" title', () => {
    expect(
      fromLinkedInTab(
        'https://ca.linkedin.com/jobs/view/4011111111',
        'Maple Health hiring Product Designer in Toronto, ON | LinkedIn',
      ),
    ).toMatchObject({ company: 'Maple Health', title: 'Product Designer' });
  });

  it('keeps the job from the search pane and asks for its own page', () => {
    const job = fromLinkedInTab(
      'https://www.linkedin.com/jobs/search/?currentJobId=4012345678&keywords=frontend',
      'frontend Jobs | LinkedIn',
    );
    expect(job).toMatchObject({
      company: '',
      title: '',
      posting_url: 'https://www.linkedin.com/jobs/view/4012345678/',
    });
    expect(job.hint).toMatch(/own page/);
  });

  it('says to open a job when the tab is not one', () => {
    const job = fromLinkedInTab('https://www.linkedin.com/feed/', 'Feed | LinkedIn');
    expect(job.posting_url).toBe('');
    expect(job.hint).toMatch(/Open a LinkedIn job/);
  });

  it('knows LinkedIn by its host only', () => {
    expect(isLinkedIn('https://ca.linkedin.com/jobs/view/1')).toBe(true);
    expect(isLinkedIn('https://notlinkedin.com/')).toBe(false);
    expect(isLinkedIn('https://example.com/?r=linkedin.com')).toBe(false);
  });
});

describe('findExisting', () => {
  const applications = [
    { id: 'a', company: 'Northwind Robotics', title: 'Senior Frontend Engineer', posting_url: null },
    { id: 'b', company: 'Acme', title: 'Staff Engineer', posting_url: 'https://www.linkedin.com/jobs/view/4099999999/' },
  ];

  it('matches the same LinkedIn job, whatever its tracking parameters', () => {
    expect(
      findExisting(applications, { posting_url: 'https://linkedin.com/jobs/view/4099999999?trk=x', company: '', title: '' }),
    ).toBe(applications[1]);
  });

  it('matches the same company and title, ignoring case and punctuation', () => {
    expect(findExisting(applications, { company: 'northwind robotics', title: 'Senior Frontend Engineer!' })).toBe(
      applications[0],
    );
  });

  it('finds nothing for a new role', () => {
    expect(findExisting(applications, { company: 'Northwind Robotics', title: 'Designer' })).toBeNull();
  });
});
