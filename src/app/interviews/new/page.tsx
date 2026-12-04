import type { Metadata } from "next";
import { Suspense } from "react";
import { NewInterviewForm } from "@/features/applications";
import { APPLICATION_PARAM, applicationHref } from "@/lib/routes";
import { ApplicationsBreadcrumb, FormPage } from "@/features/shell";
import { getApplications } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

const TITLE = "Add interview";

export const metadata: Metadata = {
  title: `${TITLE} · Bigfoot`,
};

export default function NewInterviewPage({ searchParams }: PageProps<"/interviews/new">) {
  return (
    <Suspense fallback={<FormPage current="/home" onAddPage title={TITLE} />}>
      <NewInterview searchParams={searchParams} />
    </Suspense>
  );
}

async function NewInterview({ searchParams }: Pick<PageProps<"/interviews/new">, "searchParams">) {
  const user = await getCurrentUser();
  const [applications, params] = await Promise.all([getApplications(user.id), searchParams]);
  // An application page's Add interview is for that application; an id that isn't one of theirs leaves the choice to them.
  const application = applications.find((app) => app.id === params[APPLICATION_PARAM]);
  if (!application) {
    return (
      <FormPage user={user} current="/home" onAddPage title={TITLE}>
        <NewInterviewForm applications={applications} />
      </FormPage>
    );
  }
  return (
    <FormPage
      user={user}
      current="/home"
      onAddPage
      title={TITLE}
      subtitle={`${application.company} · ${application.title}`}
      back={<ApplicationsBreadcrumb href={applicationHref(application.id)}>{application.company}</ApplicationsBreadcrumb>}
    >
      <NewInterviewForm application={application} />
    </FormPage>
  );
}
