import type { Metadata } from "next";
import { Suspense } from "react";
import { ApplicationsPage, ApplicationsPageSkeleton } from "@/features/applications";
import { getApplications, getPostings } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: "Applications · Bigfoot",
};

// The progress filter and sort (`?progress=waiting&sort=next`) are read in the browser
// (useApplicationsView), so the page doesn't wait on searchParams.
export default function Page() {
  return (
    <Suspense fallback={<ApplicationsPageSkeleton />}>
      <Applications />
    </Suspense>
  );
}

async function Applications() {
  const user = await getCurrentUser();
  const [applications, postings] = await Promise.all([getApplications(user.id), getPostings(user.id)]);
  return <ApplicationsPage user={user} applications={applications} postings={postings} />;
}
