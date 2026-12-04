import { interviewMark, type MarkedInterview } from "@/components/shared/status-tone/status-tone";
import type { Status } from "@/lib/applications";
import { interviewCount } from "@/lib/format";

/** What the strip needs of an interview: the applications list's interviews and the journey's both have it. */
export type StripInterview = MarkedInterview;

/**
 * An application's interviews as a strip of marks (colours from interviewMark), with how many are
 * completed beside it, read to screen readers as a sentence. Nothing when there are none.
 */
export function InterviewStrip({ interviews, status }: { interviews: readonly StripInterview[]; status: Status }) {
  if (interviews.length === 0) return null;
  // The next one is the first still ahead: a Cancelled interview never is.
  const next = status === "active" ? interviews.findIndex((interview) => !interview.completed && !interview.cancelled) : -1;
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
