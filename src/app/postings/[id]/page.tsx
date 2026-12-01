import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PostingPage, PostingPageSkeleton } from "@/features/applications";
import { getApplications, getPostings } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";
import { applicationHref } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Posting · Bigfoot",
};

export default function Page({ params }: PageProps<"/postings/[id]">) {
  return (
    <Suspense fallback={<PostingPageSkeleton />}>
      <Posting params={params} />
    </Suspense>
  );
}

async function Posting({ params }: Pick<PageProps<"/postings/[id]">, "params">) {
  const user = await getCurrentUser();
  const [{ id }, postings] = await Promise.all([params, getPostings(user.id)]);
  // The API has no single-posting read here: find it among the job seeker's own. A deleted posting,
  // a malformed id and another job seeker's all come up empty, and look the same.
  const posting = postings.find((p) => p.id === id);
  if (posting) return <PostingPage user={user} posting={posting} />;
  // Mark applied keeps the id (BIG-304), so a posting applied to opens as its application.
  if ((await getApplications(user.id)).some((a) => a.id === id)) redirect(applicationHref(id));
  notFound();
}
