import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { InterviewsPage, InterviewsPageSkeleton } from "@/features/interviews";
import { getApplications } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: "Interviews · Bigfoot",
};

// The list shown (`?show=completed`) and the calendar's month and day are read in the browser, so
// the page doesn't wait on searchParams.
export default function Page() {
  return (
    <Suspense fallback={<InterviewsPageSkeleton />}>
      <Interviews />
    </Suspense>
  );
}

async function Interviews() {
  const user = await getCurrentUser();
  const applications = await getApplications(user.id);
  // The page is laid out around today, so it renders at request time, never in a prefetch.
  await connection();
  return <InterviewsPage user={user} applications={applications} />;
}
