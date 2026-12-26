import type { Metadata } from "next";
import { Suspense } from "react";
import { InterviewPageSkeleton } from "@/features/applications";
import { DemoInterview } from "@/features/demo";

export const metadata: Metadata = {
  title: "Interview · Bigfoot Demo",
};

export default function Page({ params, searchParams }: PageProps<"/demo/applications/[id]/interviews/[interviewId]">) {
  return (
    <Suspense fallback={<InterviewPageSkeleton />}>
      <DemoInterview params={params} searchParams={searchParams} />
    </Suspense>
  );
}
