"use client";

import { Target } from "lucide-react";
import { ChartCard } from "@/components/shared";
import { BarRows, barCells, ReportTable, type BarRow } from "@/features/reports/report-charts/report-charts";
import { plural, type ForecastPoint, type OfferForecast as Forecast, type WeeklyTarget } from "@/lib/reports";

/** How far each application has got, beside its company on wide screens. */
const POINT_LABELS: Record<ForecastPoint, string> = {
  "heard-back": "Heard back",
  "round-1": "Round 1",
  "round-2": "Round 2",
  "round-3": "Round 3+",
};

/** The same, as a screen reader hears it. */
const POINT_SPOKEN: Record<ForecastPoint, string> = {
  "heard-back": "heard back",
  "round-1": "round 1",
  "round-2": "round 2",
  "round-3": "round 3 or later",
};

/**
 * The headline: the counted processes' chance of at least one Offer, as a whole percentage, never a
 * number of offers, as nobody gets a fraction of one.
 */
export function forecastTitle({ chances, atLeastOne }: Forecast): string {
  if (chances.length === 0) return "Too early to tell what your active processes add up to";
  const percent = Math.round(atLeastOne * 100);
  if (percent === 0) return "Your active processes haven't reached a point that has led to an Offer yet";
  const count = chances.length === 1 ? "Your 1 active process gives" : `Your ${chances.length} active processes give`;
  return `${count} you about ${article(percent)} ${percent}% chance of an Offer`;
}

/** "an" before a percentage said with a vowel sound: 8, 11, 18, and 80 to 89. */
function article(percent: number): "a" | "an" {
  return percent === 8 || percent === 11 || percent === 18 || (percent >= 80 && percent <= 89) ? "an" : "a";
}

/**
 * Offer forecast (GLOSSARY.md): a bar per Active application that has heard back, its chance of an
 * Offer, highest first, then the weekly target. On a phone a bar names its company only.
 */
export function OfferForecast({ forecast, tables, className }: { forecast: Forecast; tables: boolean; className?: string }) {
  const label = "Chance of an Offer, by application";
  const rows: BarRow[] = forecast.chances.map(({ application, point, chance }) => {
    const percent = Math.round(chance * 100);
    return {
      key: application.id,
      label: tables ? (
        `${application.company} · ${POINT_LABELS[point]}`
      ) : (
        <>
          {application.company}
          <span className="max-sm:hidden"> · {POINT_LABELS[point]}</span>
        </>
      ),
      value: percent,
      text: `${percent}%`,
      spoken: `${application.company}, ${POINT_SPOKEN[point]}: ${percent}% chance of an Offer`,
    };
  });
  return (
    <ChartCard
      eyebrow="Offer forecast"
      title={forecastTitle(forecast)}
      meta="Each one’s chance is how often your closed applications that got as far ended in an Offer."
      note={forecast.tooEarly.length > 0 ? `Too early to tell: ${forecast.tooEarly.map((app) => app.company).join(", ")}` : undefined}
      className={className}
    >
      {rows.length > 0 &&
        (tables ? (
          <ReportTable label={label} head={["Application", "Chance of an Offer"]} rows={barCells(rows)} />
        ) : (
          <BarRows label={label} rows={rows} max={100} />
        ))}
      <WeeklyTargetBlock target={forecast.target} />
    </ChartCard>
  );
}

/**
 * Weekly target (GLOSSARY.md): how many to send a week and why, then this week's count with a bar
 * that fills at the target. Its lines stack on a phone.
 */
function WeeklyTargetBlock({ target: { perOffer, weekly, sent } }: { target: WeeklyTarget }) {
  return (
    <div className="flex flex-col gap-4 rounded-control border border-line p-4 sm:flex-row sm:items-center">
      <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-brand-softer text-fg-brand sm:flex">
        <Target className="size-5" />
      </span>
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <p className="m-0 font-semibold text-heading">Send {weekly} a week.</p>
        <p className="m-0 type-meta text-body">At your rates, one offer takes about {plural(perOffer, "application", "applications")}.</p>
      </div>
      <div className="flex flex-col gap-1.5 sm:min-w-40">
        <p className="m-0 type-meta text-body">
          <span className="font-semibold text-heading tabular-nums">
            {sent} of {weekly}
          </span>{" "}
          sent this week
        </p>
        <span aria-hidden className="block h-2.5 overflow-hidden rounded-full bg-surface">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Math.round((sent / weekly) * 100))}%` }} />
        </span>
      </div>
    </div>
  );
}
