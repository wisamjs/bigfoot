"use client";

import { usePrefetchRoutes } from "@/hooks/use-prefetch-routes";
import { useAppHref } from "@/components/shared";
import { useSaveStatus, type SaveTracker } from "@/hooks/use-save-status";
import { CategoryRecord } from "@/features/applications/category-record/category-record";
import { InterviewHeading } from "@/features/applications/interview-heading/interview-heading";
import { InterviewNotesForm, PrepNotesForm, type NotesFieldName } from "@/features/applications/interview-notes-form/interview-notes-form";
import { InterviewProgress } from "@/features/applications/interview-progress/interview-progress";
import { RoundNav } from "@/features/applications/round-nav/round-nav";
import { isOver, type Application, type Interview, type PrepLookBack, type PrepTakeaway } from "@/lib/applications";
import type { CategoryRecord as RecordData } from "@/lib/repeated-questions";
import { prefetchHrefs } from "@/lib/routes";
import { interviewErrors, isValid } from "@/lib/validation";
import { useAppActions } from "@/features/shell";

/**
 * Leaving with an edit not yet saved asks first: the page puts this inside UnsavedChanges. The page
 * works out `lookBack`, `showsOn`, and `record` from every application.
 */
export function InterviewEditor({
  app,
  interview,
  lookBack,
  showsOn,
  record = null,
  editDetails = false,
}: {
  app: Application;
  interview: Interview;
  lookBack?: PrepLookBack;
  showsOn?: PrepTakeaway[];
  /** Its category's record, beside the prep notes of an upcoming interview (categoryRecord). */
  record?: RecordData | null;
  /** Opens Edit details at once, as the application page's Add the date asks. */
  editDetails?: boolean;
}) {
  const { updateInterviewAction } = useAppActions();
  // The other Rounds, latest first, then the application page, also after a save expires them.
  const appHref = useAppHref();
  usePrefetchRoutes(prefetchHrefs(app, interview.id).map(appHref));
  const trackers = {
    what_they_asked: useSaveStatus(),
    how_it_went: useSaveStatus(),
    takeaway: useSaveStatus(),
  };
  const prepSave = useSaveStatus();
  const save = (field: NotesFieldName, tracker: SaveTracker) => (value: string | null) => {
    const changes = { [field]: value };
    const problems = interviewErrors(changes);
    if (!isValid(problems)) return { problem: problems[field], sent: null };
    return { problem: undefined, sent: tracker.run(() => updateInterviewAction(app.id, interview.id, changes)) };
  };
  const upcoming = !isOver(interview);
  const interviewNotes = (
    <InterviewNotesForm
      key={`notes-${interview.id}`}
      interview={interview}
      upcoming={upcoming}
      trackers={trackers}
      onSave={(field, value) => save(field, trackers[field])(value)}
      showsOn={showsOn}
    />
  );
  const prepNotes = (
    <PrepNotesForm
      key={`prep-${interview.id}`}
      interview={interview}
      upcoming={upcoming}
      tracker={prepSave}
      onSave={save("prep_notes", prepSave)}
      lookBack={lookBack}
    />
  );
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <InterviewHeading app={app} interview={interview} editOnOpen={editDetails} />
      <InterviewProgress app={app} current={interview.id} />
      <div className="flex flex-col gap-6 sm:gap-8">
        {interview.completed ? (
          <>
            {interviewNotes}
            {prepNotes}
          </>
        ) : (
          <>
            {record ? (
              // Prep notes take three fifths where there is room beside the sidebar; under 1100 px the record goes under them.
              <div className="grid grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-5 sm:gap-8">
                <div className="min-w-0 min-[1100px]:col-span-3">{prepNotes}</div>
                <div className="min-w-0 min-[1100px]:col-span-2">
                  <CategoryRecord record={record} />
                </div>
              </div>
            ) : (
              prepNotes
            )}
            {interviewNotes}
          </>
        )}
      </div>
      <RoundNav app={app} interview={interview} />
    </div>
  );
}
