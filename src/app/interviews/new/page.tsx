import type { Metadata } from "next";
import { Suspense } from "react";
import { NewInterviewForm } from "@/features/applications";
import { APPLICATION_PARAM } from "@/lib/routes";
import { AppHeader, FormPage } from "@/features/shell";
import { getApplications } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

const TITLE = "Add interview";

export const metadata: Metadata = {
  title: `${TITLE} · Bigfoot`,
};

export default function NewInterviewPage({ searchParams }: PageProps<"/interviews/new">) {
  return (
    <Suspense fallback={<FormPage header={<AppHeader current="/home" onAddPage />} title={TITLE} />}>
      <NewInterview searchParams={searchParams} />
    </Suspense>
  );
}

async function NewInterview({ searchParams }: Pick<PageProps<"/interviews/new">, "searchParams">) {
  const user = await getCurrentUser();
  const [applications, params] = await Promise.all([getApplications(user.id), searchParams]);
  // An application page's Add interview chooses its application; an id that isn't one of theirs chooses none.
  const chosen = params[APPLICATION_PARAM];
  const applicationId = applications.some((app) => app.id === chosen) ? (chosen as string) : "";
  return (
    <FormPage header={<AppHeader user={user} current="/home" onAddPage />} title={TITLE}>
      <NewInterviewForm applications={applications} applicationId={applicationId} />
    </FormPage>
  );
}
