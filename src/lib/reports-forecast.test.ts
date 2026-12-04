import { describe, expect, it } from "vitest";
import { application, interview } from "@/test/applications";
import { drySpell, offerForecast } from "@/lib/reports";
import type { Application } from "@/lib/applications";

// Today is Tuesday 10 November 2026 (src/test/clock.ts); this week runs from Monday 9 November.

/** `count` Completed interviews a week apart, from `from` (a month and day of 2026). */
function rounds(app: string, count: number, [month, day] = [9, 10]) {
  return Array.from({ length: count }, (_, i) =>
    interview(`${app}-${i}`, { at: new Date(Date.UTC(2026, month - 1, day + 7 * i, 15)).toISOString() }),
  );
}

function ahead(id: string, at: string) {
  return interview(id, { at, completed: false });
}

const closed = (id: string, fields: Partial<Application>) =>
  application(id, { applied_on: "2026-09-01", status: "closed", outcome: "no_offer", cause: "rejected", is_waiting: false, ...fields });

// Heard back: Offer, Alder, Birch, and Cedar (Withdrawn's left out), 1 Offer in 4. Round 1: 1 in 3.
// Round 2: only 2 reached it, too early to tell.
const offer = closed("offer", { company: "Offer", outcome: "offer", cause: null, interviews: rounds("offer", 2) });
const alder = closed("alder", { company: "Alder", interviews: rounds("alder", 2) });
const birch = closed("birch", { company: "Birch", interviews: rounds("birch", 1) });
const cedar = closed("cedar", { company: "Cedar" });
const withdrawn = closed("withdrawn", { company: "Withdrawn", cause: "withdrawn", interviews: rounds("withdrawn", 3) });

const fernway = application("fernway", { company: "Fernway", applied_on: "2026-10-01", interviews: rounds("fernway", 1, [10, 5]) });
const kestrel = application("kestrel", { company: "Kestrel", applied_on: "2026-11-03", interviews: [ahead("k", "2026-11-20T15:00:00Z")] });
const northwind = application("northwind", { company: "Northwind", applied_on: "2026-10-01", interviews: rounds("northwind", 2, [10, 5]) });
// Applied this week with no reply: too new to count, and no process yet.
const quillon = application("quillon", { company: "Quillon", applied_on: "2026-11-09" });

const apps = [offer, alder, birch, cedar, withdrawn, fernway, kestrel, northwind, quillon];
const today = new Date();

describe("offer forecast", () => {
  it("gives each Active application that heard back the share of Closed ones that got as far and ended in an Offer", () => {
    const forecast = offerForecast(apps, today)!;
    expect(forecast.chances.map(({ application, point, chance }) => [application.company, point, Math.round(chance * 100)])).toEqual([
      ["Fernway", "round-1", 33],
      ["Kestrel", "heard-back", 25],
    ]);
    // At least one Offer: 1 minus the chance that neither ends in one.
    expect(forecast.atLeastOne).toBeCloseTo(1 - (2 / 3) * (3 / 4));
  });

  it("leaves a point fewer than 3 Closed applications reached out, as too early to tell", () => {
    expect(offerForecast(apps, today)!.tooEarly.map((app) => app.company)).toEqual(["Northwind"]);
  });

  it("is null until the job seeker has an Offer", () => {
    expect(
      offerForecast(
        apps.filter((app) => app !== offer),
        today,
      ),
    ).toBeNull();
  });

  it("sets the weekly target from the applications sent per Offer, too new to count left out, over 4 weeks", () => {
    // 8 counted applications for 1 Offer, so 2 a week; Quillon was sent this week.
    expect(offerForecast(apps, today)!.target).toEqual({ perOffer: 8, weekly: 2, sent: 1 });
  });

  it("asks for at least 1 a week", () => {
    const offers = Array.from({ length: 3 }, (_, i) => closed(`o${i}`, { outcome: "offer", cause: null }));
    expect(offerForecast(offers, today)!.target).toEqual({ perOffer: 1, weekly: 1, sent: 0 });
  });
});

describe("dry-spell warning", () => {
  // First interviews 3, 5, 9, 10, and 12 days after applying.
  const history = [3, 5, 9, 10, 12].map((days, i) =>
    closed(`h${i}`, {
      applied_on: "2026-09-01",
      interviews: [interview(`h${i}`, { at: `2026-09-${String(1 + days).padStart(2, "0")}T15:00:00Z` })],
    }),
  );

  it("is hidden with no applications at all", () => {
    expect(drySpell([], today)).toBeNull();
  });

  it("is hidden while an Active application has an interview booked more than 14 days ahead", () => {
    expect(drySpell([application("a", { interviews: [ahead("i", "2026-11-25T15:00:00Z")] })], today)).toBeNull();
  });

  it("names the last booked day, Closed applications' interviews left out", () => {
    const later = closed("later", { interviews: [ahead("l", "2026-12-30T15:00:00Z")] });
    expect(drySpell([kestrel, later], today)).toEqual({ lastBooked: new Date(2026, 10, 20), firstInterview: null, fillsWeekOf: null });
  });

  it("has no last booked day when nothing is booked", () => {
    expect(drySpell([quillon], today)?.lastBooked).toBeNull();
  });

  it("names the middle number of days to a first interview, with 5 to go on, and the week today's applications fill", () => {
    // 9 days from Tuesday 10 November is Thursday 19 November, in the week of Monday 16 November.
    expect(drySpell(history, today)).toEqual({ lastBooked: null, firstInterview: 9, fillsWeekOf: new Date(2026, 10, 16) });
    expect(drySpell(history.slice(1), today)?.firstInterview).toBeNull();
  });
});
