import { interviewMark } from "@/components/shared/status-tone/status-tone";
import type { Status, Interview } from "@/lib/applications";
import { interviewCount } from "@/lib/format";

/** What the strip needs of an interview: the applications list's interviews and the journey's both have it. */
export type StripInterview = Pick<Interview, "completed" | "at">;

/**
 * An application's interviews as a strip of marks, in the order given (by date, then Unscheduled
 * ones), with "2 of 4" beside it: interviews completed, of all, as the application page's "2 of 4
 * interviews completed" (BIG-259). Each mark takes its colour from interviewMark: the next one, the
 * first not completed of an In progress application, in the brand colour. Screen readers hear "2 of
 * 4 interviews completed". Nothing when there are no interviews.
 */
export function InterviewStrip({ interviews, status }: { interviews: readonly StripInterview[]; status: Status }) {
  if (interviews.length === 0) return null;
  const next = status === "in_progress" ? interviews.findIndex((interview) => !interview.completed) : -1;
  const completed = interviews.filter((interview) => interview.completed).length;
  const total = interviews.length;
  return (
    <p className="m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-body">
      <span aria-hidden className="flex flex-wrap items-center gap-1">
        {interviews.map((interview, i) => (
          // eslint-disable-next-line @eslint-react/no-array-index-key -- a journey's interviews have no id, and the marks are decoration drawn in the order given.
          <span key={i} data-mark className={`h-1.5 w-4 rounded-full ${interviewMark(interview, status, i === next)}`} />
        ))}
      </span>
      <span aria-hidden className="whitespace-nowrap tabular-nums">
        {completed} of {total}
      </span>
      <span className="sr-only">
        {completed} of {interviewCount(total)} completed
      </span>
    </p>
  );
}
