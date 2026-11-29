import type { Metadata } from "next";
import { Suspense } from "react";
import { NewApplicationForm } from "@/features/applications";
import { AppHeader, FormPage } from "@/features/shell";
import { getCurrentUser } from "@/lib/dal";

const TITLE = "Add application";

export const metadata: Metadata = {
  title: `${TITLE} · Bigfoot`,
};

export default function NewApplicationPage() {
  return (
    <Suspense fallback={<FormPage header={<AppHeader current="/home" onAddPage />} title={TITLE} />}>
      <NewApplication />
    </Suspense>
  );
}

async function NewApplication() {
  const user = await getCurrentUser();
  return (
    <FormPage header={<AppHeader user={user} current="/home" onAddPage />} title={TITLE}>
      <NewApplicationForm />
    </FormPage>
  );
}
