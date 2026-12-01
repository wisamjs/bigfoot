import { beforeEach, vi } from "vitest";

/**
 * Every unit, component, and extension test runs at this moment, not today, so no test passes
 * one day and fails the next: a date picker opens on November 2026 and "the 15th" is always
 * 15 November. Noon, so the day is the same in every time zone CI or a laptop runs in.
 */
export const NOW = new Date(2026, 10, 10, 12);

// Only Date is faked: setTimeout and performance.now() stay real, so Testing Library's waits
// and anything that times itself still work. Frozen before the test file loads, so fixtures
// built at module load count from NOW too, and again before each test, since a test may move
// the clock (vi.setSystemTime) or put it back (vi.useRealTimers).
vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
