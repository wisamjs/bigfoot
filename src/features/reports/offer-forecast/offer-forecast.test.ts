import { describe, expect, it } from "vitest";
import { application } from "@/test/applications";
import type { Chance, OfferForecast } from "@/lib/reports";
import { forecastTitle } from "@/features/reports/offer-forecast/offer-forecast";

const chance = (company: string, value: number): Chance => ({
  application: application(company, { company }),
  point: "round-1",
  chance: value,
});
const forecast = (chances: Chance[], atLeastOne: number): OfferForecast => ({
  chances,
  tooEarly: [],
  atLeastOne,
  target: { perOffer: 4, weekly: 1, sent: 0 },
});

describe("offer forecast headline", () => {
  it("gives the chance of at least one Offer as a whole percentage, never a number of offers", () => {
    const title = forecastTitle(forecast([chance("a", 0.3), chance("b", 0.2), chance("c", 0.1)], 1 - 0.7 * 0.8 * 0.9));
    expect(title).toBe("Your 3 active processes give you about a 50% chance of an Offer");
    expect(title).not.toMatch(/\d\.\d/);
  });

  it("reads in the singular for one process", () => {
    expect(forecastTitle(forecast([chance("a", 0.34)], 0.34))).toBe("Your 1 active process gives you about a 34% chance of an Offer");
  });

  it("says “an” before a percentage said with a vowel sound", () => {
    expect(forecastTitle(forecast([chance("a", 0.08)], 0.08))).toBe("Your 1 active process gives you about an 8% chance of an Offer");
    expect(forecastTitle(forecast([chance("a", 0.83)], 0.83))).toBe("Your 1 active process gives you about an 83% chance of an Offer");
  });

  it("says no point has led to an Offer yet when the chance rounds to 0%", () => {
    const title = forecastTitle(forecast([chance("a", 0.002), chance("b", 0.001)], 0.003));
    expect(title).toBe("Your active processes haven't reached a point that has led to an Offer yet");
    expect(title).not.toMatch(/0%|0\.0/);
  });

  it("is too early to tell when no process is counted", () => {
    expect(forecastTitle(forecast([], 0))).toBe("Too early to tell what your active processes add up to");
  });
});
