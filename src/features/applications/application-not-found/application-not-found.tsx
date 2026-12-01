import Link from "next/link";
import type { ReactNode } from "react";
import { RecentlyViewed, type ViewedApplication } from "@/features/applications/recently-viewed/recently-viewed";
import { MagnifierBigfoot } from "@/components/shared";
import { Button } from "@/components/ui";
import { POSTINGS_HREF } from "@/lib/routes";

export const NOT_FOUND_TITLE = "Application not found";

export const POSTING_NOT_FOUND_TITLE = "Posting not found";

/**
 * What the application page shows for a deleted application, a malformed id and another job
 * seeker's application alike (BIG-174): Bigfoot with an empty folder, why it may be missing, Back
 * to Home, and the applications this browser opened recently that still exist.
 */
export function ApplicationNotFound({ applications }: { applications: ViewedApplication[] }) {
  return (
    <NotFound
      title={NOT_FOUND_TITLE}
      lead="It may have been deleted, or the link may be wrong. Everything else you’ve added is on Home."
      back={{ href: "/home", text: "Back to Home" }}
    >
      <div className="mt-6 flex w-full justify-center">
        <RecentlyViewed applications={applications} />
      </div>
    </NotFound>
  );
}

/**
 * What the posting page shows for a deleted posting, a malformed id and another job seeker's posting
 * alike (BIG-305): as an application's, with Back to postings.
 */
export function PostingNotFound() {
  return (
    <NotFound
      title={POSTING_NOT_FOUND_TITLE}
      lead="It may have been deleted, or the link may be wrong. The postings you’ve saved are on your postings list."
      back={{ href: POSTINGS_HREF, text: "Back to postings" }}
    />
  );
}

function NotFound({
  title,
  lead,
  back,
  children,
}: {
  title: string;
  lead: string;
  back: { href: string; text: string };
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <MagnifierBigfoot className="h-auto w-60 max-w-full" />
      <div className="flex max-w-prose flex-col gap-3">
        <h1 className="m-0 type-page-title text-heading">{title}</h1>
        <p className="m-0 type-lead text-body">{lead}</p>
      </div>
      <Button asChild size="lg">
        <Link href={back.href}>{back.text}</Link>
      </Button>
      {children}
    </div>
  );
}
