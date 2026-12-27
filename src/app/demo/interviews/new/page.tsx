import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoNewInterview } from "@/features/demo";
import { FormPage } from "@/features/shell";

const TITLE = "Add interview";

export const metadata: Metadata = {
  title: `${TITLE} · Bigfoot Demo`,
};

export default function Page({ searchParams }: PageProps<"/demo/interviews/new">) {
  return (
    <Suspense fallback={<FormPage current="/home" onAddPage title={TITLE} />}>
      <DemoNewInterview searchParams={searchParams} />
    </Suspense>
  );
}
