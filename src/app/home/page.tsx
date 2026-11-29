import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomePage, HomePageSkeleton } from "@/features/home/home-page";
import { getApplications } from "@/lib/api";
import { getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = {
  title: "Home · Bigfoot",
};

export default function Page() {
  return (
    <Suspense fallback={<HomePageSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await getCurrentUser();
  const applications = await getApplications(user.id);
  // The page is laid out around today, so it renders at request time, never in a prefetch.
  await connection();
  return <HomePage user={user} applications={applications} />;
}
