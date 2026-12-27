import { Link } from "@/components/shared";
import { useId } from "react";
import { Badge, Button, Card } from "@/components/ui";
import { categoryLabel } from "@/lib/applications";
import { plural } from "@/lib/reports";
import type { CategoryRecord as RecordData } from "@/lib/repeated-questions";
import { categoryQuestionsHref } from "@/lib/routes";

/**
 * Beside an upcoming interview's prep notes: how the job seeker has done in its category, and the
 * questions that category asks most, with a link to all of them on Reports.
 */
export function CategoryRecord({ record: { category, passRate, questions } }: { record: RecordData }) {
  const eyebrowId = useId();
  const headingId = useId();
  const label = categoryLabel(category);
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby={`${eyebrowId} ${headingId}`} className="flex min-w-0 flex-col gap-4 p-5 sm:p-7">
        <div className="flex flex-col gap-1">
          <p id={eyebrowId} className="m-0 type-eyebrow text-body">
            Your {label} rounds
          </p>
          <h2 id={headingId} className="m-0 type-section text-heading">
            {passRate ? `Passed ${passRate.passed} of ${passRate.known}` : "Too few to tell yet"}
          </h2>
        </div>
        {questions.length === 0 ? (
          <p className="m-0 text-sm text-body">No question asked twice yet.</p>
        ) : (
          <>
            <ul aria-label={`What ${label} interviews asked most`} className="m-0 flex list-none flex-col gap-3 p-0">
              {questions.map(({ text, times }) => (
                <li key={text} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 break-words text-heading">{text}</span>
                  <Badge tone="brand" pill nowrap>
                    {plural(times, "time", "times")}
                  </Badge>
                </li>
              ))}
            </ul>
            <Button asChild variant="link" className="self-start">
              <Link href={categoryQuestionsHref(category)}>All {label} questions</Link>
            </Button>
          </>
        )}
      </section>
    </Card>
  );
}
