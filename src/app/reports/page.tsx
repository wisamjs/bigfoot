import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ReportsPage, ReportsPageSkeleton } from "@/features/reports";
import { getApplications, getPostings } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: "Reports · Bigfoot",
};

// The period (`?period=30d`) is read in the browser, so the page doesn't wait on searchParams.
export default function Page() {
  return (
    <Suspense fallback={<ReportsPageSkeleton />}>
      <Reports />
    </Suspense>
  );
}

async function Reports() {
  const user = await getCurrentUser();
  const [applications, postings] = await Promise.all([getApplications(user.id), getPostings(user.id)]);
  // The reports count to today, so the page renders at request time, never in a prefetch.
  await connection();
  return <ReportsPage user={user} applications={applications} postings={postings} />;
}
