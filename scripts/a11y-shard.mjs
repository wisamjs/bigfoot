// Splits a11y.mjs's pages into shards for CI's parallel runners. Pages are split, not colour
// schemes: reflow and the keyboard checks run on the first scheme only, so a light/dark split
// would be lopsided.

/**
 * The shard A11Y_SHARD names, as { index, total } with index from 1; every page when unset.
 * @param {string | undefined} value
 */
export function parseShard(value) {
  if (!value?.trim()) return { index: 1, total: 1 };
  const match = /^(\d+)\/(\d+)$/.exec(value.trim());
  const index = Number(match?.[1]);
  const total = Number(match?.[2]);
  if (!match || total < 1 || index < 1 || index > total) {
    throw new Error(`A11Y_SHARD must look like 1/2 (shard 1 of 2), not "${value}"`);
  }
  return { index, total };
}

/**
 * Roughly how long a page takes to check, in page loads: the page in each scheme, at 320px and on a
 * phone; each state in each scheme and on a phone.
 * @param {{ states?: unknown[] }} page
 */
export function pageCost(page) {
  return 4 + 3 * (page.states?.length ?? 0);
}

/**
 * Each page goes to the shard with the least work so far, costliest first, so the shards take about as long.
 * @template {{ states?: unknown[] }} P
 * @param {P[]} pages
 * @param {{ index: number, total: number }} shard
 * @returns {P[]} in the pages' own order
 */
export function shardPages(pages, { index, total }) {
  const load = Array.from({ length: total }, () => 0);
  const owner = new Map();
  const byCost = pages.map((page, i) => ({ page, i })).sort((a, b) => pageCost(b.page) - pageCost(a.page) || a.i - b.i);
  for (const { page, i } of byCost) {
    const lightest = load.indexOf(Math.min(...load));
    load[lightest] += pageCost(page);
    owner.set(i, lightest + 1);
  }
  return pages.filter((_, i) => owner.get(i) === index);
}
