import type { Metadata } from "next";
import { Suspense } from "react";
import { PostingsPage, PostingsPageSkeleton } from "@/features/applications";
import { getPostings } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: "Postings · Bigfoot",
};

// The row just saved (`?added=<id>`) is read in the browser, so the page doesn't wait on searchParams.
export default function Page() {
  return (
    <Suspense fallback={<PostingsPageSkeleton />}>
      <Postings />
    </Suspense>
  );
}

async function Postings() {
  const user = await getCurrentUser();
  return <PostingsPage user={user} postings={await getPostings(user.id)} />;
}
