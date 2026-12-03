"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui";
import { CategoryBadge, ChartCard } from "@/components/shared";
import { setViewParams } from "@/features/shell";
import { categoryLabel, type InterviewCategory } from "@/lib/applications";
import { plural } from "@/lib/reports";
import type { RepeatedQuestion } from "@/lib/repeated-questions";
import { REPORT_CATEGORY_PARAM } from "@/lib/routes";

const TITLE = "Questions you keep getting";
/** The questions shown until See all opens the rest. */
const SHOWN = 3;

/**
 * Reports' Improve tab: questions asked in more than one completed interview, most often first. With
 * `category`, its questions alone, and a line that clears the filter.
 */
export function RepeatedQuestions({ questions, category }: { questions: RepeatedQuestion[]; category: InterviewCategory | null }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const shown = open ? questions : questions.slice(0, SHOWN);
  return (
    <ChartCard title={TITLE} meta="All time · from what they asked">
      {category && (
        <p className="m-0 type-meta text-body">
          Showing {categoryLabel(category)} questions ·{" "}
          <Button variant="inline" onClick={() => setViewParams({ [REPORT_CATEGORY_PARAM]: null }, { push: true })}>
            Show all
          </Button>
        </p>
      )}
      {questions.length === 0 ? (
        <p className="m-0 text-sm text-body">
          Questions show here once an interviewer asks one you’ve heard before. Write what they asked on each interview’s page, one question
          per line.
        </p>
      ) : (
        <ul id={listId} aria-label={TITLE} className="m-0 flex list-none flex-col gap-4 p-0">
          {shown.map((question) => (
            <QuestionRow key={question.text} question={question} />
          ))}
        </ul>
      )}
      {questions.length > SHOWN && (
        <Button variant="link" className="self-start" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          {open ? "Show fewer" : `See all ${questions.length} questions`}
        </Button>
      )}
    </ChartCard>
  );
}

/** The question, its categories under it, and how often it came up; on a phone the count goes under them too. */
function QuestionRow({ question: { text, times, companies, categories } }: { question: RepeatedQuestion }) {
  return (
    <li className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="font-medium break-words text-heading">{text}</span>
        <span className="flex flex-wrap gap-1.5">
          {categories.map((category) => (
            <CategoryBadge key={category} category={category} />
          ))}
        </span>
      </div>
      <span className="shrink-0 type-meta text-body">
        {plural(times, "time", "times")} · {plural(companies, "company", "companies")}
      </span>
    </li>
  );
}
