// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { FIELD_LENGTH, applicationUpdate, cleanJob, findExisting, missingFields, newApplication, today } from '../src/application.js';

const answer = { company: 'Acme', title: 'Staff Engineer', on: '2026-11-30' };

describe('newApplication', () => {
  it('adds an applied one In progress, applied today, with its job posting', () => {
    expect(newApplication({ ...answer, postingUrl: 'https://boards.greenhouse.io/acme/jobs/1', shortlist: false })).toEqual({
      company: 'Acme',
      title: 'Staff Engineer',
      applied_on: '2026-11-30',
      posting_url: 'https://job-boards.greenhouse.io/acme/jobs/1',
    });
  });

  it('shortlists one with no applied date, and leaves out a job posting it lacks', () => {
    expect(newApplication({ ...answer, postingUrl: '', shortlist: true })).toEqual({
      company: 'Acme',
      title: 'Staff Engineer',
      status: 'shortlisted',
    });
  });
});

describe('applicationUpdate', () => {
  const update = (status) => applicationUpdate({ status }, { ...answer, postingUrl: 'https://quill.example/em' });

  it('marks a Shortlisted one applied today', () => {
    expect(update('shortlisted')).toEqual({
      company: 'Acme',
      title: 'Staff Engineer',
      status: 'in_progress',
      applied_on: '2026-11-30',
      posting_url: 'https://quill.example/em',
    });
  });

  it('keeps the status and applied date of one already applied to, or Done', () => {
    for (const status of ['in_progress', 'done']) {
      expect(update(status)).toEqual({ company: 'Acme', title: 'Staff Engineer', posting_url: 'https://quill.example/em' });
    }
  });
});

describe('cleanJob', () => {
  it('clips the company and title to what the API takes, and cleans the job posting', () => {
    const job = cleanJob({ company: 'A'.repeat(300), title: undefined, posting_url: 'https://x.example/j?utm_source=y', source: 'page' });
    expect(job).toEqual({ company: 'A'.repeat(FIELD_LENGTH), title: '', posting_url: 'https://x.example/j', source: 'page' });
  });
});

describe('missingFields', () => {
  it('names the empty required fields in the form’s order', () => {
    expect(missingFields({ company: '', title: '' })).toEqual(['company', 'title']);
    expect(missingFields({ company: 'Acme', title: '' })).toEqual(['title']);
    expect(missingFields({ company: 'Acme', title: 'Engineer' })).toEqual([]);
  });
});

describe('today', () => {
  it('is the local date, not UTC’s', () => {
    expect(today(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
    expect(today(new Date(2026, 11, 1, 0, 1))).toBe('2026-12-01');
  });
});

describe('findExisting', () => {
  const applications = [
    { id: 'a', company: 'Northwind Robotics', title: 'Senior Frontend Engineer', posting_url: null },
    { id: 'b', company: 'Acme', title: 'Staff Engineer', posting_url: 'https://www.linkedin.com/jobs/view/4099999999/' },
    { id: 'c', company: 'Lumen', title: 'Backend', posting_url: 'https://job-boards.greenhouse.io/lumenlabs/jobs/123' },
  ];

  it('matches the same LinkedIn job, whatever its tracking parameters', () => {
    expect(
      findExisting(applications, { posting_url: 'https://linkedin.com/jobs/view/4099999999?trk=x', company: '', title: '' }),
    ).toBe(applications[1]);
  });

  it('matches a Greenhouse posting added from Add application, opened on the old board host', () => {
    expect(
      findExisting(applications, { posting_url: 'https://boards.greenhouse.io/lumenlabs/jobs/123?gh_src=x', company: 'Lumen Labs', title: 'x' }),
    ).toBe(applications[2]);
  });

  it('matches the same company and title, ignoring case and punctuation', () => {
    expect(findExisting(applications, { company: 'northwind robotics', title: 'Senior Frontend Engineer!' })).toBe(applications[0]);
  });

  it('finds nothing for a new role', () => {
    expect(findExisting(applications, { company: 'Northwind Robotics', title: 'Designer' })).toBeNull();
  });
});
