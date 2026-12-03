// Questions interviewers keep asking (GLOSSARY.md, what they asked): matched across every completed
// interview's what they asked, for Reports' Improve tab and an upcoming interview's page.
import {
  INTERVIEW_CATEGORIES,
  isClosed,
  isScheduled,
  questions,
  type Application,
  type Interview,
  type InterviewCategory,
  type ScheduledInterview,
} from "@/lib/applications";
import { categoryPassRate, type PassRate } from "@/lib/reports";

/** A question asked in more than one completed interview, in its latest wording. */
export type RepeatedQuestion = {
  text: string;
  /** The interviews that asked it. */
  times: number;
  /** The different companies whose interviews asked it. */
  companies: number;
  /** The categories of the interviews that asked it, in INTERVIEW_CATEGORIES' order. */
  categories: InterviewCategory[];
};

/** A question repeats once this many interviews have asked it. */
const REPEATED = 2;

/**
 * What two questions share when they match: lower-cased, punctuation dropped, spaces collapsed and
 * trimmed. Empty for a line of only punctuation, which matches nothing.
 */
export function questionKey(question: string): string {
  return question.toLowerCase().replace(/\p{P}/gu, "").replace(/\s+/g, " ").trim();
}

type Asked = { app: Application; interview: ScheduledInterview; text: string };

/**
 * Questions asked in at least two completed interviews, all time, most often first, then the most
 * recently asked; with `category`, only that category's interviews count. A question counts once per interview.
 */
export function repeatedQuestions(applications: Application[], category: InterviewCategory | null = null): RepeatedQuestion[] {
  const groups = new Map<string, Asked[]>();
  for (const app of applications) {
    for (const interview of app.interviews) {
      if (!interview.completed || !isScheduled(interview) || (category !== null && interview.category !== category)) continue;
      for (const [key, text] of askedOnce(interview)) groups.set(key, [...(groups.get(key) ?? []), { app, interview, text }]);
    }
  }
  return [...groups.values()]
    .filter((asked) => asked.length >= REPEATED)
    .map((asked) => ({ asked, latest: asked.toSorted((a, b) => b.interview.at.localeCompare(a.interview.at))[0] }))
    .toSorted((a, b) => b.asked.length - a.asked.length || b.latest.interview.at.localeCompare(a.latest.interview.at))
    .map(({ asked, latest }) => ({
      text: latest.text,
      times: asked.length,
      companies: new Set(asked.map(({ app }) => app.company.trim().toLowerCase())).size,
      categories: INTERVIEW_CATEGORIES.filter((c) => asked.some(({ interview }) => interview.category === c)),
    }));
}

/** An interview's questions by their key, each once, in the wording first written; blank keys left out. */
function askedOnce(interview: Interview): Map<string, string> {
  const asked = new Map<string, string>();
  for (const text of questions(interview.what_they_asked)) {
    const key = questionKey(text);
    if (key && !asked.has(key)) asked.set(key, text);
  }
  return asked;
}

/** An upcoming interview's category record: its pass rate, and the questions its category asks most. */
export type CategoryRecord = {
  category: InterviewCategory;
  /** Null when the category has too few passed or not-passed interviews to tell. */
  passRate: PassRate | null;
  /** At most `RECORD_QUESTIONS`, asked at least twice in the category. */
  questions: RepeatedQuestion[];
};

const RECORD_QUESTIONS = 3;

/**
 * The record an upcoming interview of an Active application shows beside its prep notes; null for
 * one that is completed or of a Closed application, and when there's neither a pass rate nor a repeated question.
 */
export function categoryRecord(applications: Application[], app: Application, interview: Interview): CategoryRecord | null {
  if (interview.completed || isClosed(app)) return null;
  const { category } = interview;
  const passRate = categoryPassRate(applications, category);
  const asked = repeatedQuestions(applications, category).slice(0, RECORD_QUESTIONS);
  return passRate || asked.length > 0 ? { category, passRate, questions: asked } : null;
}
