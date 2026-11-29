import { Suspense } from "react";
import { AccountDeletedNotice, LandingPage } from "@/features/landing";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <LandingPage
      notice={
        <Suspense>
          <AccountDeletedNotice searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}
