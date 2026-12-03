"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { Badge, Button, Card, Skeleton, ToggleGroup, ToggleGroupItem } from "@/components/ui";
import { useToday } from "@/hooks/use-today";
import { CategoryBadge, ChartCard, GROUP_TONE, TakeawayBox } from "@/components/shared";
import { setViewParams } from "@/features/shell";
import { NeedsANudge } from "@/features/reports/needs-a-nudge/needs-a-nudge";
import { barCells, BarRows, noReply, ReportTable, WeekBars, weekLabel, type BarRow } from "@/features/reports/report-charts/report-charts";
import { categoryLabel, type Application, type Cause } from "@/lib/applications";
import { shortDay } from "@/lib/format";
import {
  AHEAD_DAYS,
  busiestWeek,
  causeLabel,
  getReports,
  middleDays,
  needsNudge,
  parseReportPeriod,
  plural,
  REPORT_PERIOD_LABELS,
  REPORT_PERIODS,
  takeawaySource,
  weakestStep,
  type ReportPeriod,
  type Step,
  type Reports,
  type Totals,
} from "@/lib/reports";

/** The period, in the URL as `?period=30d`, so a reload or a shared link opens the same one. */
export const PERIOD_PARAM = "period";

/**
 * Needs a nudge, which counts all time, then the period control and every card, worked out in the
 * browser, which alone knows the viewer's days; until then, the cards' shapes.
 */
export function ReportsView({ applications }: { applications: Application[] }) {
  const period = parseReportPeriod(useSearchParams().get(PERIOD_PARAM));
  const today = useToday();
  return (
    <>
      {today && <NeedsANudge needsNudge={needsNudge(applications, today)} />}
      <PeriodControl period={period} />
      {today ? <ReportCards reports={getReports(applications, period, today)} /> : <ReportCardsSkeleton />}
    </>
  );
}

function ReportCards({ reports }: { reports: Reports }) {
  const [tables, setTables] = useState(false);
  return (
    <>
      <TotalsCard totals={reports.totals} period={reports.period} />
      <div className={GRID}>
        <WeeksCard reports={reports} tables={tables} />
        <FunnelCard reports={reports} tables={tables} />
        <RepliesCard reports={reports} tables={tables} />
        <PassRatesCard reports={reports} tables={tables} />
        <StandingsCard reports={reports} />
        {reports.takeaways.length > 0 && <TakeawaysCard reports={reports} />}
      </div>
      <Button variant="link" className="self-start" aria-pressed={tables} onClick={() => setTables(!tables)}>
        {tables ? "Show these reports as charts" : "Show these reports as tables"}
      </Button>
    </>
  );
}

/** Two cards to a row where there is room beside the sidebar, one below 1100 px. */
const GRID = "grid grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-2";

/** The totals' and four cards' shapes, for the page's loading state and before the browser knows today. */
export function ReportCardsSkeleton() {
  return (
    <>
      <Skeleton className="h-36 w-full rounded-card" />
      <div className={GRID}>
        {[0, 1, 2, 3].map((card) => (
          <Skeleton key={card} className="h-72 w-full rounded-card" />
        ))}
      </div>
    </>
  );
}

/** 30 days, 90 days, or All time; each pick is a history entry, so Back returns to the last. */
function PeriodControl({ period }: { period: ReportPeriod }) {
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span id={labelId} className="text-sm font-medium text-heading">
        Period
      </span>
      <ToggleGroup
        type="single"
        aria-labelledby={labelId}
        value={period}
        onValueChange={(value) =>
          value && setViewParams({ [PERIOD_PARAM]: value === "90d" ? null : parseReportPeriod(value) }, { push: true })
        }
      >
        {REPORT_PERIODS.map((choice) => (
          <ToggleGroupItem key={choice} value={choice} className="whitespace-nowrap">
            {REPORT_PERIOD_LABELS[choice]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** "the 30 days before", for the change in applications sent. */
function changeText(change: number, period: ReportPeriod): string {
  const before = `the ${REPORT_PERIOD_LABELS[period]} before`;
  if (change === 0) return `Same as ${before}`;
  return `${Math.abs(change)} ${change > 0 ? "more" : "fewer"} than ${before}`;
}

function offersText(offers: Totals["offers"]): string {
  if (offers.length === 0) return "None yet";
  if (offers.length > 1) return offers.map((offer) => offer.company).join(", ");
  const [{ company, rounds }] = offers;
  return rounds === 0 ? company : `${company}, after ${plural(rounds, "interview", "interviews")}`;
}

/** Heard back's detail: "11 of 27 · 4 too new to count", leaving out the applications too new to count. */
function heardBackText({ heardBack, sent, tooNew }: Totals): string {
  const counted = sent - tooNew;
  return tooNew === 0
    ? `${heardBack} of ${plural(counted, "application", "applications")}`
    : `${heardBack} of ${counted} · ${tooNew} too new to count`;
}

function TotalsCard({ totals, period }: { totals: Totals; period: ReportPeriod }) {
  const counted = totals.sent - totals.tooNew;
  const percent = counted === 0 ? 0 : Math.round((totals.heardBack / counted) * 100);
  const metrics: { label: string; value: string; detail: string | null; success?: boolean }[] = [
    { label: "Applications sent", value: String(totals.sent), detail: totals.change === null ? null : changeText(totals.change, period) },
    { label: "Heard back", value: `${percent}%`, detail: heardBackText(totals) },
    { label: "Interviews ahead", value: String(totals.interviewsAhead), detail: `In the next ${AHEAD_DAYS} days` },
    {
      label: totals.offers.length === 1 ? "Offer" : "Offers",
      value: String(totals.offers.length),
      detail: offersText(totals.offers),
      success: true,
    },
  ];
  return (
    <Card edge="brand" asChild>
      <section
        aria-label={period === "all" ? "Totals for all time" : `Totals for the last ${REPORT_PERIOD_LABELS[period]}`}
        className="p-5 sm:p-6"
      >
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="flex min-w-0 flex-col gap-1">
              <dt className="order-2 text-sm font-medium text-heading">{metric.label}</dt>
              <dd
                className={`order-1 m-0 type-display ${metric.success && metric.value !== "0" ? "text-fg-success-strong" : "text-heading"}`}
              >
                {metric.value}
              </dd>
              {metric.detail && <dd className="order-3 m-0 type-meta break-words text-body">{metric.detail}</dd>}
            </div>
          ))}
        </dl>
      </section>
    </Card>
  );
}

function WeeksCard({ reports: { weeks }, tables }: { reports: Reports; tables: boolean }) {
  const total = weeks.reduce((sum, week) => sum + week.count, 0);
  const busiest = busiestWeek(weeks);
  const label = "Applications sent each week, and how many heard back";
  return (
    <ChartCard
      title="Applications sent, and how many heard back"
      meta={`${plural(weeks.length, "week", "weeks")} · ${total} in all`}
      note={
        busiest
          ? `Your busiest week was ${busiest.current ? "this week" : shortDay(busiest.start)}, with ${plural(busiest.count, "application", "applications")}.`
          : "No applications sent in these weeks."
      }
    >
      {tables ? (
        <ReportTable
          label={label}
          head={["Week", "Sent", "Heard back", "No reply", "Too new to tell"]}
          rows={weeks.map((week) => ({
            key: week.start.toISOString(),
            cells: [weekLabel(week), week.count, week.heardBack, noReply(week), week.tooNew],
          }))}
        />
      ) : (
        <WeekBars weeks={weeks} label={label} />
      )}
    </ChartCard>
  );
}

/** Each step's name, the round 3 one shortened on a phone. */
const STEP_LABELS: Record<Step["id"], ReactNode> = {
  applied: "Applied",
  "heard-back": "Heard back",
  "round-1": "Round 1",
  "round-2": "Round 2",
  "round-3": (
    <>
      <span className="sm:hidden">Round 3+</span>
      <span className="max-sm:hidden">Round 3 or later</span>
    </>
  ),
  offer: "Offer",
};

/** The weakest step, as the funnel's note names it. */
const STEP_SENTENCES: Record<Step["id"], string> = {
  applied: "Applying",
  "heard-back": "Getting a reply",
  "round-1": "Getting to round 1",
  "round-2": "Getting past round 1",
  "round-3": "Getting past round 2",
  offer: "Getting an Offer",
};

/** What to do when one cause keeps coming late, for the causes where there is something to do. */
const LATE_CAUSE_ADVICE: Partial<Record<Cause, string>> = {
  position_filled: "ask about their timeline in round 2",
};

function funnelNote({ steps, lateCause }: Reports["funnel"]): string {
  const weakest = weakestStep(steps);
  if (weakest === null) return "No applications yet.";
  const late =
    lateCause &&
    `Late on, all ${lateCause.count} ${causeLabel(lateCause.cause)} came after round 3${LATE_CAUSE_ADVICE[lateCause.cause] ? `: ${LATE_CAUSE_ADVICE[lateCause.cause]}` : ""}.`;
  return [`${STEP_SENTENCES[weakest.id]} is your biggest step.`, late].filter(Boolean).join(" ");
}

function FunnelCard({ reports: { funnel }, tables }: { reports: Reports; tables: boolean }) {
  const weakest = weakestStep(funnel.steps);
  const rows: BarRow[] = funnel.steps.map((step) => ({
    key: step.id,
    label: STEP_LABELS[step.id],
    value: step.value,
    text: step.share === null ? String(step.value) : `${step.value} · ${step.share}%`,
    warning: step === weakest,
  }));
  const label = "How far your applications get";
  return (
    <ChartCard title={label} meta={`All time · ${plural(funnel.steps[0].value, "application", "applications")}`} note={funnelNote(funnel)}>
      {tables ? (
        <ReportTable label={label} head={["Step", "Applications · share of the step before"]} rows={barCells(rows)} />
      ) : (
        <BarRows label={label} rows={rows} />
      )}
    </ChartCard>
  );
}

/** The replies card's note on who hasn't answered yet, three at most, with their days so far. */
function waitingText(waiting: Reports["waitingOnReply"]): string | null {
  if (waiting.length === 0) return null;
  const shown = waiting.slice(0, 3);
  const more = waiting.length - shown.length;
  const names = list([...shown.map((w) => w.company), ...(more > 0 ? [`${more} more`] : [])]);
  const days = list(shown.map((w) => String(w.days)));
  const verb = waiting.length === 1 ? "hasn’t" : "haven’t";
  return `${names} ${verb} replied yet, at ${days} ${shown.length === 1 && shown[0].days === 1 ? "day" : "days"}.`;
}

function list(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function RepliesCard({ reports: { replies, waitingOnReply }, tables }: { reports: Reports; tables: boolean }) {
  const middle = middleDays(replies);
  const rows: BarRow[] = replies.map((reply, i) => ({
    key: `${reply.company}-${i}`,
    label: reply.company,
    value: reply.days,
    text: plural(reply.days, "day", "days"),
  }));
  const note = [
    middle === null ? "No replies in this period." : `The middle is ${plural(middle, "day", "days")}.`,
    waitingText(waitingOnReply),
  ]
    .filter(Boolean)
    .join(" ");
  const label = "Days to a first reply";
  return (
    <ChartCard title={label} meta="From applying to the first interview booked" note={note}>
      {rows.length > 0 &&
        (tables ? (
          <ReportTable label={label} head={["Application", "Days"]} rows={barCells(rows)} />
        ) : (
          <BarRows label={label} rows={rows} />
        ))}
    </ChartCard>
  );
}

/** The pass-rate card's note: the lowest category and its latest takeaway, then the ones with too few to tell. */
function passRatesNote({ rows, tooFew, lowest, takeaway }: Reports["passRates"]): string | undefined {
  if (rows.length === 0 && tooFew.length === 0) return "No interviews completed yet.";
  return (
    [
      lowest && `${categoryLabel(lowest)} is where you most often stop.`,
      takeaway && `Your latest takeaway for it: “${takeaway}”`,
      tooFew.length > 0 && `${list(tooFew.map(categoryLabel))}: too few to tell yet.`,
    ]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function PassRatesCard({ reports: { passRates }, tables }: { reports: Reports; tables: boolean }) {
  const label = "How often you pass each kind of interview";
  const rows: BarRow[] = passRates.rows.map(({ category, passed, known }) => ({
    key: category,
    label: tables ? categoryLabel(category) : <CategoryBadge category={category} />,
    value: Math.round((passed / known) * 100),
    text: `${passed} of ${known}`,
    warning: category === passRates.lowest,
  }));
  return (
    <ChartCard
      title={label}
      meta={passRates.tooFew.length > 0 ? "All time · fewer than 3 left out" : "All time"}
      note={passRatesNote(passRates)}
    >
      {rows.length > 0 &&
        (tables ? (
          <ReportTable label={label} head={["Category", "Passed"]} rows={barCells(rows)} />
        ) : (
          <BarRows label={label} rows={rows} />
        ))}
    </ChartCard>
  );
}

function StandingsCard({ reports: { standings, totals } }: { reports: Reports }) {
  return (
    <ChartCard
      title="Where every application stands"
      meta={plural(totals.sent, "application", "applications")}
      note={standings.length === 0 ? "No applications sent in this period." : undefined}
    >
      {standings.length > 0 && (
        <ul aria-label="Where every application stands" className="m-0 flex list-none flex-col p-0">
          {standings.map((row) => (
            <li key={row.id} className="flex items-center gap-3 border-t border-line py-2.5 text-base first:border-t-0">
              <Badge tone={GROUP_TONE[row.progress]} pill dot>
                {row.label}
              </Badge>
              <span className="ml-auto font-semibold text-heading tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function TakeawaysCard({ reports: { takeaways } }: { reports: Reports }) {
  return (
    <ChartCard title="Takeaways you keep writing" meta="From your interview notes">
      <ul aria-label="Takeaways you keep writing" className="m-0 flex list-none flex-col gap-3 p-0">
        {takeaways.map((takeaway) => (
          <TakeawayBox key={takeaway.text} source={`${plural(takeaway.times, "time", "times")} · latest ${takeawaySource(takeaway)}`}>
            {takeaway.text}
          </TakeawayBox>
        ))}
      </ul>
    </ChartCard>
  );
}
