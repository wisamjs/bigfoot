// What's helping (GLOSSARY.md, Reports): whether the job seeker's habits go with passing more
// interviews, from their own completed interviews, all time. Worked out each time, never stored.
import { byInterviewOrder, INTERVIEW_CATEGORIES, type Application, type Interview, type InterviewCategory } from "@/lib/applications";
import { passed } from "@/lib/reports";

/** Passed and known (passed or not passed) interviews. */
export type Tally = { passed: number; known: number };

/** Each row's tally, or null when too few are known to tell. */
export type PrepNotes = { with: Tally | null; without: Tally | null };

/** A category's interviews before its first takeaway for next time, and after it. */
export type TakeawayTally = { category: InterviewCategory; before: Tally; after: Tally };

export type WhatsHelping = {
  prepNotes: PrepNotes;
  /** Categories with enough known interviews on both sides, in INTERVIEW_CATEGORIES' order. */
  takeaways: TakeawayTally[];
};

/** Each prep-notes row needs this many known interviews. */
const PREP_NOTES_NEEDED = 3;
/** Each side of a category's takeaway needs this many known interviews. */
const TAKEAWAY_NEEDED = 2;

type Result = { interview: Interview; passed: boolean };

/** Every completed interview whose result is known. */
function results(applications: Application[]): Result[] {
  return applications.flatMap((app) =>
    app.interviews.flatMap((interview) => {
      const result = passed(app, interview);
      return result === null ? [] : [{ interview, passed: result }];
    }),
  );
}

function tally(results: Result[]): Tally {
  return { passed: results.filter((r) => r.passed).length, known: results.length };
}

function enough(results: Result[]): Tally | null {
  return results.length >= PREP_NOTES_NEEDED ? tally(results) : null;
}

function written(text: string | null): boolean {
  return Boolean(text?.trim());
}

/**
 * Per category, the interviews up to and including the first completed one with a takeaway (written
 * after it, so that interview went without), against those after it.
 */
function takeaways(known: Result[], completed: Interview[]): TakeawayTally[] {
  return INTERVIEW_CATEGORIES.flatMap((category) => {
    const first = completed.find((i) => i.category === category && written(i.takeaway));
    if (!first) return [];
    const inCategory = known.filter(({ interview }) => interview.category === category);
    const before = inCategory.filter(({ interview }) => byInterviewOrder(interview, first) <= 0);
    const after = inCategory.filter(({ interview }) => byInterviewOrder(interview, first) > 0);
    return before.length >= TAKEAWAY_NEEDED && after.length >= TAKEAWAY_NEEDED
      ? [{ category, before: tally(before), after: tally(after) }]
      : [];
  });
}

/** Pass rates with prep notes and without, and before and after each category's first takeaway, all time. */
export function whatsHelping(applications: Application[]): WhatsHelping {
  const known = results(applications);
  const completed = applications
    .flatMap((app) => app.interviews)
    .filter((i) => i.completed && i.at !== null)
    .toSorted(byInterviewOrder);
  return {
    prepNotes: {
      with: enough(known.filter(({ interview }) => written(interview.prep_notes))),
      without: enough(known.filter(({ interview }) => !written(interview.prep_notes))),
    },
    takeaways: takeaways(known, completed),
  };
}

/** The card shows when either part has enough: both prep-notes rows, or a category's takeaway. */
export function hasWhatsHelping({ prepNotes, takeaways }: WhatsHelping): boolean {
  return (prepNotes.with !== null && prepNotes.without !== null) || takeaways.length > 0;
}

/** A tally's pass rate, 0 to 1. */
export function passRate({ passed, known }: Tally): number {
  return passed / known;
}
