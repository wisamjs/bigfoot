"use client";

import { updateInterviewAction } from "@/app/applications/actions";
import { usePrefetchRoutes } from "@/hooks/use-prefetch-routes";
import { useSaveStatus, type SaveTracker } from "@/hooks/use-save-status";
import { InterviewHeading } from "@/features/applications/interview-heading/interview-heading";
import { InterviewNotesForm, PrepNotesForm, type NotesFieldName } from "@/features/applications/interview-notes-form/interview-notes-form";
import { InterviewProgress } from "@/features/applications/interview-progress/interview-progress";
import { RoundNav } from "@/features/applications/round-nav/round-nav";
import { isAbandoned, type Application, type Interview, type PrepLookBack, type PrepTakeaway } from "@/lib/applications";
import { prefetchHrefs } from "@/lib/routes";
import { interviewErrors, isValid } from "@/lib/validation";

/**
 * Leaving with an edit not yet saved asks first: the page puts this inside UnsavedChanges. The page
 * works out `lookBack` and `showsOn` from every application.
 */
export function InterviewEditor({
  app,
  interview,
  lookBack,
  showsOn,
  editDetails = false,
}: {
  app: Application;
  interview: Interview;
  lookBack?: PrepLookBack;
  showsOn?: PrepTakeaway[];
  /** Opens Edit details at once, as the application page's Add the date asks. */
  editDetails?: boolean;
}) {
  // The other Rounds, latest first, then the application page, also after a save expires them.
  usePrefetchRoutes(prefetchHrefs(app, interview.id));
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
  const upcoming = !interview.completed && !isAbandoned(app, interview);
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
            {prepNotes}
            {interviewNotes}
          </>
        )}
      </div>
      <RoundNav app={app} interview={interview} />
    </div>
  );
}
