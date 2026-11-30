import { Badge, Card, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui";
import { ApplicationProgress } from "@/components/shared";
import { journeyNext, journeyStatus, progressLabel } from "@/features/journey/journey-text/journey-text";
import { parseDay } from "@/lib/applications";
import { DATE_TBD, shortDay } from "@/lib/format";
import { journeyGroups, type JourneyApplication, type JourneyGroup } from "@/lib/journey";

/**
 * Where things stand (BIG-197): the journey's applications, Offers first, then Interviewing, then
 * Waiting to hear back. Each row has the company and role, progress (ApplicationProgress, as the
 * applications list draws it: its group as a pill, with "Waiting · 13 days", and its InterviewStrip)
 * and Next. The pill names the group, so the groups have no heading rows (BIG-208). On a phone each
 * row stacks into one column. Rendered in the browser only (JourneyView), so `now` is the viewer's.
 */
export function JourneyApplications({ applications, now }: { applications: JourneyApplication[]; now: Date }) {
  const groups = journeyGroups(applications);
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby="journey-where-title" className="flex min-w-0 flex-col overflow-hidden">
        <CardHeader>
          <CardTitle id="journey-where-title">Where things stand</CardTitle>
        </CardHeader>
        {groups.length === 0 ? (
          <p className="m-0 px-4 pb-6 text-body sm:px-6">No applications in progress right now.</p>
        ) : (
          <Table flush>
            <TableHeader className="max-sm:sr-only">
              <tr>
                <TableHead scope="col" className="sm:w-2/5">
                  Company
                </TableHead>
                <TableHead scope="col" className="max-sm:hidden">
                  Progress
                </TableHead>
                <TableHead scope="col" className="max-sm:hidden">
                  Next
                </TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {groups.flatMap((group) =>
                group.applications.map((app) => (
                  <Row
                    key={`${app.company}|${app.title}|${app.applied_on}`}
                    app={app}
                    group={group.id}
                    now={now}
                    first={app === groups[0].applications[0]}
                  />
                )),
              )}
            </TableBody>
          </Table>
        )}
      </section>
    </Card>
  );
}

function Row({ app, group, now, first }: { app: JourneyApplication; group: JourneyGroup["id"]; now: Date; first: boolean }) {
  return (
    // The first row has no rule above it: on a phone the head row is hidden, and it would sit under the title.
    <TableRow className={first ? "[&>*]:border-t-0" : undefined}>
      <TableCell>
        <p className="m-0 font-semibold text-heading">{app.company}</p>
        <p className="m-0 text-sm text-body">{app.title}</p>
        <div className="mt-3 flex flex-col gap-2 sm:hidden">
          <Progress app={app} group={group} now={now} />
          <Next app={app} now={now} />
        </div>
      </TableCell>
      <TableCell className="max-sm:hidden">
        <Progress app={app} group={group} now={now} />
      </TableCell>
      <TableCell className="max-sm:hidden">
        <Next app={app} now={now} />
      </TableCell>
    </TableRow>
  );
}

/** The group as a pill, then its InterviewStrip ("2 of 4"), or "Applied Nov 18" before any interview. */
function Progress({ app, group, now }: { app: JourneyApplication; group: JourneyGroup["id"]; now: Date }) {
  return (
    <ApplicationProgress
      group={group}
      label={progressLabel(app, group, now)}
      interviews={app.interviews}
      status={journeyStatus(app)}
      noInterviews={<p className="m-0 text-sm text-body">Applied {shortDay(parseDay(app.applied_on))}</p>}
    />
  );
}

/** What comes next: the next interview's title and when, "Thinking it over" for an Offer, or "Nothing booked yet". */
function Next({ app, now }: { app: JourneyApplication; now: Date }) {
  const next = journeyNext(app, now);
  if (next.kind === "offer") return <p className="m-0 font-semibold text-fg-success-strong">Thinking it over</p>;
  if (next.kind === "nothing") return <p className="m-0 text-body">Nothing booked yet</p>;
  if (next.kind === "unscheduled") {
    return (
      <p className="m-0">
        <span className="block font-semibold text-heading">{next.title}</span>
        <span className="block text-sm text-body">{DATE_TBD}</span>
      </p>
    );
  }
  const when = <time dateTime={next.at}>{next.when}</time>;
  // Soon stands out as a filled badge: brand-pink words alone would read as a link (hierarchy.md, Signifiers 1).
  return (
    <p className="m-0 font-semibold text-heading">
      {next.title} ·{" "}
      {next.soon ? (
        <Badge tone="brand" nowrap>
          {when}
        </Badge>
      ) : (
        when
      )}
    </p>
  );
}
