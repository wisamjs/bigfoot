import { Suspense } from "react";
import { AddApplicationDialog } from "@/features/applications";
import { SAVE_PARAM } from "@/lib/routes";

// Add application followed from any page (BIG-283): /applications/new, intercepted, opens as a
// dialog over that page instead of leaving it. Opened directly, ../../../applications/new redirects.
// `?save=posting`, from the postings list and the header's Save posting, makes Save posting its
// brand button (BIG-305).
export default function Page({ searchParams }: PageProps<"/applications/new">) {
  return (
    <Suspense>
      <Dialog searchParams={searchParams} />
    </Suspense>
  );
}

async function Dialog({ searchParams }: Pick<PageProps<"/applications/new">, "searchParams">) {
  const { [SAVE_PARAM]: save } = await searchParams;
  return <AddApplicationDialog saves={save === "posting" ? "posting" : "application"} />;
}
