import type { Metadata } from "next";
import { Suspense } from "react";
import { POSTING_NOT_FOUND_TITLE, PostingNotFoundPage } from "@/features/applications";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: `${POSTING_NOT_FOUND_TITLE} · Bigfoot`,
};

/** Shown for a deleted posting, a malformed id and another job seeker's posting alike. */
export default function NotFound() {
  return (
    <Suspense fallback={<PostingNotFoundPage />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  return <PostingNotFoundPage user={await getCurrentUser()} />;
}
