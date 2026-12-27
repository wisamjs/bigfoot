import type { Metadata } from "next";
import { Suspense } from "react";
import { PostingPageSkeleton } from "@/features/applications";
import { DemoPosting } from "@/features/demo";

export const metadata: Metadata = {
  title: "Posting · Bigfoot Demo",
};

export default function Page({ params }: PageProps<"/demo/postings/[id]">) {
  return (
    <Suspense fallback={<PostingPageSkeleton />}>
      <DemoPosting params={params} />
    </Suspense>
  );
}
