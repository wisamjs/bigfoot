import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoSharedJourney } from "@/features/demo";
import { SharedPageSkeleton } from "@/features/journey";

export const metadata: Metadata = {
  title: "Shared journey · Bigfoot Demo",
};

/** A Demo share link: opens only in the browser that made it, from the Demo's own data. */
export default function Page({ params }: PageProps<"/demo/journey/[id]">) {
  return (
    <Suspense fallback={<SharedPageSkeleton />}>
      <DemoSharedJourney params={params} />
    </Suspense>
  );
}
