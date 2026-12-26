import type { Metadata } from "next";
import { Suspense } from "react";
import { ApplicationPageSkeleton } from "@/features/applications";
import { DemoApplication } from "@/features/demo";

export const metadata: Metadata = {
  title: "Application · Bigfoot Demo",
};

export default function Page({ params }: PageProps<"/demo/applications/[id]">) {
  return (
    <Suspense fallback={<ApplicationPageSkeleton />}>
      <DemoApplication params={params} />
    </Suspense>
  );
}
