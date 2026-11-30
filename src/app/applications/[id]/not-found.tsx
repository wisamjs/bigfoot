import type { Metadata } from "next";
import { Suspense } from "react";
import { NOT_FOUND_TITLE, ApplicationNotFoundPage } from "@/features/applications";
import { getApplications, getShortlist } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: `${NOT_FOUND_TITLE} · Bigfoot`,
};

/** Shown for a deleted application, a malformed id and another job seeker's application alike. */
export default function NotFound() {
  return (
    <Suspense fallback={<ApplicationNotFoundPage applications={[]} />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  const user = await getCurrentUser();
  const [applications, shortlist] = await Promise.all([getApplications(user.id), getShortlist(user.id)]);
  return (
    <ApplicationNotFoundPage
      user={user}
      applications={[...applications, ...shortlist].map(({ id, company, title }) => ({ id, company, title }))}
    />
  );
}
