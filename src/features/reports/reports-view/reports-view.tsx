"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useToday } from "@/hooks/use-today";
import { CategoryBadge, ChartCard, EmptyState, PeekOverBigfoot } from "@/components/shared";
import { setViewParams } from "@/features/shell";
import { NeedsANudge } from "@/features/reports/needs-a-nudge/needs-a-nudge";
import { DrySpellWarning } from "@/features/reports/dry-spell-warning/dry-spell-warning";
import { OfferForecast } from "@/features/reports/offer-forecast/offer-forecast";
import { RepeatedQuestions } from "@/features/reports/repeated-questions/repeated-questions";
import { WhatsHelping } from "@/features/reports/whats-helping/whats-helping";
import { WhichRolesReply } from "@/features/reports/which-roles-reply/which-roles-reply";
import { barCells, BarRows, noReply, ReportTable, WeekBars, weekLabel, type BarRow } from "@/features/reports/report-charts/report-charts";
import {
  categoryLabel,
  parseInterviewCategory,
  type Application,
  type Cause,
  type InterviewCategory,
  type Posting,
} from "@/lib/applications";
import { repeatedQuestions } from "@/lib/repeated-questions";
import { hasWhatsHelping, whatsHelping } from "@/lib/whats-helping";
import { whichRolesReply } from "@/lib/which-roles-reply";
import { REPORT_CATEGORY_PARAM } from "@/lib/routes";
import {
  AHEAD_DAYS,
  causeLabel,
  drySpell,
  getReports,
  needsNudge,
  offerForecast,
  parseReportPeriod,
  parseReportTab,
  plural,
  REPORT_PERIOD_LABELS,
  REPORT_PERIODS,
  weakestStep,
  type DrySpell,
  type NeedsNudge,
  type OfferForecast as Forecast,
  type ReportPeriod,
  type ReportTab,
  type Step,
  type WeakStep,
  type Reports,
  type Totals,
} from "@/lib/reports";

/** The tab, in the URL as `?tab=progress` (none for Now), so a reload or a shared link opens the same one. */
export const TAB_PARAM = "tab";
/** The period, in the URL as `?period=30d`, so a reload or a shared link opens the same one. */
export const PERIOD_PARAM = "period";

/** The line under the heading: the question the tab answers. */
const TAB_LEADS: Record<ReportTab, string> = {
  now: "What to do this week.",
  progress: "How your search is going.",
  improve: "What’s working, and where to aim.",
};

/** The line under the page's heading, which changes with the tab. */
export function ReportsLead() {
  return <p className="m-0 type-lead text-body">{TAB_LEADS[parseReportTab(useSearchParams().get(TAB_PARAM))]}</p>;
}

/**
 * Now, Progress, and Improve, each pick a history entry, so Back returns to the last. The cards are
 * worked out in the browser, which alone knows the viewer's days; until then, their shapes.
 */
export function ReportsView({ applications, postings }: { applications: Application[]; postings: Posting[] }) {
  const params = useSearchParams();
  const tab = parseReportTab(params.get(TAB_PARAM));
  const period = parseReportPeriod(params.get(PERIOD_PARAM));
  const today = useToday();
  const [tables, setTables] = useState(false);
  const now = today && {
    needsNudge: needsNudge(applications, today),
    forecast: offerForecast(applications, today),
    drySpell: drySpell(applications, today),
  };
  const reports = today && getReports(applications, period, today);
  return (
    <>
      <Tabs
        value={tab}
        // Arrow keys move between the tabs and Enter picks one, so moving doesn't add history entries.
        activationMode="manual"
        onValueChange={(value) => setViewParams({ [TAB_PARAM]: value === "now" ? null : parseReportTab(value) }, { push: true })}
      >
        <TabsList aria-label="Reports">
          <NowTab count={now ? now.needsNudge.nudges.length : 0} />
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="improve">Improve</TabsTrigger>
        </TabsList>
        <TabsContent value="now">{now ? <NowCards {...now} postings={postings.length} tables={tables} /> : <CardSkeleton />}</TabsContent>
        <TabsContent value="progress">
          {reports ? <ProgressCards reports={reports} tables={tables} /> : <ReportCardsSkeleton />}
        </TabsContent>
        <TabsContent value="improve">
          {today ? (
            <ImproveCards
              applications={applications}
              today={today}
              category={parseInterviewCategory(params.get(REPORT_CATEGORY_PARAM))}
              tables={tables}
            />
          ) : (
            <CardSkeleton />
          )}
        </TabsContent>
      </Tabs>
      <Button variant="link" className="self-start" aria-pressed={tables} onClick={() => setTables(!tables)}>
        {tables ? "Show these reports as charts" : "Show these reports as tables"}
      </Button>
    </>
  );
}

/**
 * Now, with a warning count of applications in Needs a nudge, heard as "5 need a nudge"; none when
 * there are none.
 */
function NowTab({ count }: { count: number }) {
  return (
    <TabsTrigger value="now">
      Now
      {count > 0 && (
        <>
          <Badge tone="warning" pill>
            {count}
          </Badge>
          <span className="sr-only"> need a nudge</span>
        </>
      )}
    </TabsTrigger>
  );
}

type NowProps = {
  needsNudge: NeedsNudge;
  forecast: Forecast | null;
  drySpell: DrySpell | null;
  postings: number;
  tables: boolean;
};

/**
 * The dry-spell warning and the offer forecast, then Needs a nudge. Nothing needs the job seeker
 * when nothing is past the usual wait and the calendar is booked.
 */
function NowCards({ needsNudge, ...cards }: NowProps) {
  return (
    <>
      <WarningAndForecast {...cards} />
      {needsNudge.nudges.length > 0 ? (
        <NeedsANudge needsNudge={needsNudge} />
      ) : (
        !cards.drySpell && (
          <Card edge="brand">
            <EmptyState
              illustration={<PeekOverBigfoot className="h-auto w-56 max-w-full" />}
              heading="Nothing needs you this week"
              level={2}
            >
              No application is past your usual wait.
            </EmptyState>
          </Card>
        )
      )}
    </>
  );
}

/** From 1100 px, when both show, the forecast takes two columns and the warning one; below, they stack, warning first. */
function WarningAndForecast({ forecast, drySpell, postings, tables }: Omit<NowProps, "needsNudge">) {
  if (!forecast && !drySpell) return null;
  const both = forecast !== null && drySpell !== null;
  return (
    <div className={both ? "grid grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-3" : "flex flex-col"}>
      {drySpell && (
        <DrySpellWarning
          drySpell={drySpell}
          postings={postings}
          className={both ? "min-[1100px]:col-start-3 min-[1100px]:row-start-1" : undefined}
        />
      )}
      {forecast && (
        <OfferForecast
          forecast={forecast}
          tables={tables}
          className={both ? "min-[1100px]:col-span-2 min-[1100px]:col-start-1 min-[1100px]:row-start-1" : undefined}
        />
      )}
    </div>
  );
}

function ProgressCards({ reports, tables }: { reports: Reports; tables: boolean }) {
  return (
    <>
      <ActivityCard totals={reports.totals} period={reports.period} />
      <WeeksCard reports={reports} tables={tables} />
      <div className={GRID}>
        <FunnelCard reports={reports} tables={tables} />
        <PassRatesCard reports={reports} tables={tables} />
      </div>
    </>
  );
}

/**
 * Questions you keep getting, filtered to `category` when the URL names one, and What's helping beside
 * it when it has enough to compare; then Which roles reply across the width.
 */
function ImproveCards({
  applications,
  today,
  category,
  tables,
}: {
  applications: Application[];
  today: Date;
  category: InterviewCategory | null;
  tables: boolean;
}) {
  const helping = whatsHelping(applications);
  return (
    <>
      <div className={GRID}>
        <RepeatedQuestions questions={repeatedQuestions(applications, category)} category={category} />
        {hasWhatsHelping(helping) && <WhatsHelping helping={helping} tables={tables} />}
      </div>
      <WhichRolesReply roles={whichRolesReply(applications, today)} tables={tables} />
    </>
  );
}

/** Two cards to a row where there is room beside the sidebar, one below 1100 px. */
const GRID = "grid grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-2";

function CardSkeleton() {
  return <Skeleton className="h-60 w-full rounded-card" />;
}

/** Progress's shapes: the activity card, the weekly bars, and two cards to a row. */
export function ReportCardsSkeleton() {
  return (
    <>
      <Skeleton className="h-44 w-full rounded-card" />
      <Skeleton className="h-72 w-full rounded-card" />
      <div className={GRID}>
        {[0, 1].map((card) => (
          <Skeleton key={card} className="h-72 w-full rounded-card" />
        ))}
      </div>
    </>
  );
}

/** Each period as the Select lists it. */
const PERIOD_CHOICES: Record<ReportPeriod, string> = { "30d": "Last 30 days", "90d": "Last 90 days", all: "All time" };

/** Showing: Last 30 days, Last 90 days, or All time, shortened on a phone; each pick a history entry. */
function PeriodSelect({ period }: { period: ReportPeriod }) {
  const id = useId();
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <Label htmlFor={id} className="font-normal text-body max-sm:sr-only">
        Showing
      </Label>
      <Select
        value={period}
        onValueChange={(value) => setViewParams({ [PERIOD_PARAM]: value === "90d" ? null : parseReportPeriod(value) }, { push: true })}
      >
        <SelectTrigger id={id} className="min-h-11 w-auto sm:min-w-42">
          <SelectValue>
            <span className="sm:hidden">{REPORT_PERIOD_LABELS[period]}</span>
            <span className="max-sm:hidden">{PERIOD_CHOICES[period]}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {REPORT_PERIODS.map((choice) => (
            <SelectItem key={choice} value={choice}>
              {PERIOD_CHOICES[choice]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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

function ActivityCard({ totals, period }: { totals: Totals; period: ReportPeriod }) {
  const titleId = useId();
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
      <section aria-labelledby={titleId} className="flex flex-col">
        <CardHeader className="flex-nowrap gap-x-3">
          <CardTitle id={titleId} className="type-card-title">
            Your activity
          </CardTitle>
          <PeriodSelect period={period} />
        </CardHeader>
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-6 px-4 pb-5 sm:px-6 sm:pb-6 lg:grid-cols-4">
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

function WeeksCard({ reports: { weeks, period }, tables }: { reports: Reports; tables: boolean }) {
  const total = weeks.reduce((sum, week) => sum + week.count, 0);
  const label = "Applications sent each week, and how many heard back";
  return (
    <ChartCard
      title="Applications sent, and how many heard back"
      meta={`${PERIOD_CHOICES[period]} · ${plural(weeks.length, "week", "weeks")} · ${total} in all`}
      note={total === 0 ? "No applications sent in these weeks." : undefined}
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

/** The weakest step, as the funnel's note names it; never Offer, the goal rather than a step. */
const STEP_SENTENCES: Record<WeakStep["id"], string> = {
  applied: "Applying",
  "heard-back": "Getting a reply",
  "round-1": "Getting to round 1",
  "round-2": "Getting past round 1",
  "round-3": "Getting past round 2",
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
    fill: step === weakest ? "warning" : "brand",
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

function list(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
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
    fill: category === passRates.lowest ? "warning" : "brand",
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
