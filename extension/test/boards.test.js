// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { boardNames, findPostings, titleScore } from '../src/boards.js';

/** A fetch that answers only for the boards given, keyed by URL, and 404s everything else. */
function fakeFetch(boards) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const body = boards[url];
    return body ? { ok: true, json: async () => body } : { ok: false, status: 404, json: async () => ({}) };
  };
  impl.calls = calls;
  return impl;
}
const gh = (slug) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`;
const ashby = (slug) => `https://api.ashbyhq.com/posting-api/job-board/${slug}`;
const gem = (slug) => `https://api.gem.com/job_board/v0/${slug}/job_posts/`;
const ghJob = (title, location, id) => ({
  title,
  absolute_url: `https://boards.greenhouse.io/acme/jobs/${id}`,
  location: { name: location },
});
const ashbyJob = (title, location, id, extra = {}) => ({
  title,
  jobUrl: `https://jobs.ashbyhq.com/acme/${id}`,
  location,
  workplaceType: 'Remote',
  isListed: true,
  ...extra,
});

describe('boardNames', () => {
  it('tries the name joined, hyphenated, and without its suffix', () => {
    expect(boardNames('Grafana Labs')).toEqual(['grafanalabs', 'grafana-labs', 'grafana']);
    expect(boardNames('Reddit, Inc.')).toEqual(['redditinc', 'reddit-inc', 'reddit']);
    expect(boardNames('Scale AI')).toEqual(['scaleai', 'scale-ai', 'scale']);
    expect(boardNames('Jane.app')).toEqual(['jane']);
    expect(boardNames('Figma')).toEqual(['figma']);
  });

  it('gives nothing for a blank company', () => {
    expect(boardNames('  ')).toEqual([]);
  });
});

describe('titleScore', () => {
  it('scores the same words, in any punctuation or order, as 1', () => {
    expect(titleScore('Data Analyst - Intern', 'Data Analyst, Intern')).toBe(1);
    expect(titleScore('Sr. Software Engineer', 'Senior Software Engineer')).toBe(1);
  });

  it('scores a shortened title below 1 and an unrelated one low', () => {
    expect(titleScore('Software Engineer', 'Software Engineer, Labs')).toBe(0.8);
    expect(titleScore('Product Designer', 'Account Executive')).toBe(0);
  });
});

describe('findPostings', () => {
  it('finds the one posting with exactly the title, on Greenhouse', async () => {
    const fetch = fakeFetch({
      [gh('acme')]: {
        jobs: [ghJob('Senior Frontend Engineer', 'Toronto', 1), ghJob('Senior Frontend Engineer, Platform', 'Remote', 2)],
      },
    });
    expect(await findPostings('Acme', 'Sr. Frontend Engineer', { fetch })).toEqual({
      found: {
        title: 'Senior Frontend Engineer',
        url: 'https://boards.greenhouse.io/acme/jobs/1',
        location: 'Toronto',
        ats: 'Greenhouse',
      },
      choices: [],
    });
    expect(fetch.calls).toEqual([gh('acme'), ashby('acme'), gem('acme')]);
  });

  it('finds a posting on Gem, whose board is a bare array', async () => {
    const fetch = fakeFetch({
      [gem('index-exchange')]: [
        {
          title: 'Engineering Lead Manager, Exchange Platform (Real-Time Inference)',
          absolute_url: 'https://jobs.gem.com/index-exchange/am9icG9zdDr1SCVoiuxHsX-6fKl-88wL',
          location: { name: 'Toronto, Canada' },
        },
      ],
    });
    const { found } = await findPostings(
      'Index Exchange',
      'Engineering Lead Manager - Exchange Platform (Real-Time Inference)',
      { fetch },
    );
    expect(found).toEqual({
      title: 'Engineering Lead Manager, Exchange Platform (Real-Time Inference)',
      url: 'https://jobs.gem.com/index-exchange/am9icG9zdDr1SCVoiuxHsX-6fKl-88wL',
      location: 'Toronto, Canada',
      ats: 'Gem',
    });
  });

  it('offers each location when the same title is posted more than once', async () => {
    const fetch = fakeFetch({
      [ashby('acme')]: {
        jobs: [
          ashbyJob('Product Marketing Manager', 'North America', 'a'),
          ashbyJob('Product Marketing Manager', 'Europe', 'b'),
          ashbyJob('Product Designer', 'Europe', 'c'),
        ],
      },
    });
    const { found, choices } = await findPostings('Acme', 'Product Marketing Manager', { fetch });
    expect(found).toBeNull();
    expect(choices.map((c) => c.location)).toEqual(['North America · Remote', 'Europe · Remote']);
  });

  it('offers close titles when none is exact, best first', async () => {
    const fetch = fakeFetch({
      [gh('acme')]: { jobs: [ghJob('Software Engineer, Labs', 'SF', 1), ghJob('Software Engineer, Infrastructure', 'NYC', 2)] },
    });
    const { found, choices } = await findPostings('Acme', 'Software Engineer', { fetch });
    expect(found).toBeNull();
    expect(choices.map((c) => c.title)).toEqual(['Software Engineer, Labs', 'Software Engineer, Infrastructure']);
  });

  it('finds nothing when no title is close, or no board answers', async () => {
    const fetch = fakeFetch({ [gh('acme')]: { jobs: [ghJob('Account Executive', 'SF', 1)] } });
    expect(await findPostings('Acme', 'Chief Banana Officer', { fetch })).toEqual({ found: null, choices: [] });
    expect(await findPostings('Nowhere Co', 'Engineer', { fetch: fakeFetch({}) })).toEqual({ found: null, choices: [] });
  });

  it('skips unlisted Ashby jobs, and a board that fails', async () => {
    const fetch = async (url) => {
      if (url === gh('acme')) throw new TypeError('Failed to fetch');
      return { ok: true, json: async () => ({ jobs: [ashbyJob('Designer', 'Remote', 'x', { isListed: false })] }) };
    };
    expect(await findPostings('Acme', 'Designer', { fetch })).toEqual({ found: null, choices: [] });
  });

  it('asks nothing without both a company and a title', async () => {
    const fetch = fakeFetch({});
    expect(await findPostings('', 'Engineer', { fetch })).toEqual({ found: null, choices: [] });
    expect(fetch.calls).toEqual([]);
  });
});
