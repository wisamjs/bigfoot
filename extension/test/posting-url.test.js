// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { POSTING_URL_LENGTH, canonicalPostingUrl, isHttpUrl, samePosting } from '../src/posting-url.js';

describe('canonicalPostingUrl', () => {
  it('rebuilds a Greenhouse posting as Add application saves it, on job-boards.greenhouse.io', () => {
    expect(canonicalPostingUrl('https://boards.greenhouse.io/lumenlabs/jobs/123?gh_src=abc#app')).toBe(
      'https://job-boards.greenhouse.io/lumenlabs/jobs/123',
    );
    expect(canonicalPostingUrl('http://job-boards.greenhouse.io/lumenlabs/jobs/123/')).toBe(
      'https://job-boards.greenhouse.io/lumenlabs/jobs/123',
    );
  });

  it('rebuilds an Ashby posting, its /application page, and a board with dots in it', () => {
    expect(canonicalPostingUrl('https://jobs.ashbyhq.com/acme/0d6a-11/application?utm_source=x')).toBe(
      'https://jobs.ashbyhq.com/acme/0d6a-11',
    );
    expect(canonicalPostingUrl('https://jobs.ashbyhq.com/acme.io/0d6a-11')).toBe('https://jobs.ashbyhq.com/acme.io/0d6a-11');
  });

  it('leaves a board page that is not one posting as a plain link', () => {
    expect(canonicalPostingUrl('https://boards.greenhouse.io/lumenlabs')).toBe('https://boards.greenhouse.io/lumenlabs');
    expect(canonicalPostingUrl('https://jobs.ashbyhq.com/acme..io/1')).toBe('https://jobs.ashbyhq.com/acme..io/1');
  });

  it('gives a LinkedIn job its own link', () => {
    expect(canonicalPostingUrl('https://ca.linkedin.com/jobs/search/?currentJobId=4012345678&keywords=x')).toBe(
      'https://www.linkedin.com/jobs/view/4012345678/',
    );
  });

  it('drops tracking parameters and the fragment from any other link, keeping the rest', () => {
    expect(canonicalPostingUrl('https://careers.maple.example/jobs/42?utm_source=li&team=design&ref=feed#top')).toBe(
      'https://careers.maple.example/jobs/42?team=design',
    );
  });

  it('is empty for what the API would not take', () => {
    expect(canonicalPostingUrl('')).toBe('');
    expect(canonicalPostingUrl('chrome://extensions')).toBe('');
    expect(canonicalPostingUrl(`https://example.com/${'a'.repeat(POSTING_URL_LENGTH)}`)).toBe('');
  });
});

describe('samePosting', () => {
  it('matches the same posting however it was linked', () => {
    expect(samePosting('https://boards.greenhouse.io/acme/jobs/1?gh_src=x', 'https://job-boards.greenhouse.io/acme/jobs/1')).toBe(true);
    expect(samePosting('https://linkedin.com/jobs/view/4099999999?trk=x', 'https://www.linkedin.com/jobs/view/4099999999/')).toBe(true);
    expect(samePosting('https://www.quill.example/em/', 'https://quill.example/em')).toBe(true);
  });

  it('tells different postings apart, and matches nothing to no link', () => {
    expect(samePosting('https://job-boards.greenhouse.io/acme/jobs/1', 'https://job-boards.greenhouse.io/acme/jobs/2')).toBe(false);
    expect(samePosting('https://quill.example/em?team=a', 'https://quill.example/em?team=b')).toBe(false);
    expect(samePosting(null, null)).toBe(false);
    expect(samePosting('', '')).toBe(false);
  });
});

describe('isHttpUrl', () => {
  it('takes only http(s) addresses', () => {
    expect(isHttpUrl('https://bigfoot-api.vercel.app')).toBe(true);
    expect(isHttpUrl('http://localhost:8000')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('bigfoot-api.vercel.app')).toBe(false);
    expect(isHttpUrl(undefined)).toBe(false);
  });
});
