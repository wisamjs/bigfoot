import { Bookmark } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PostingsList } from "@/features/applications/postings-list/postings-list";
import { AppFooter, AppHeader } from "@/features/shell";
import { Button, Card, Container, LoadingRegion, Skeleton } from "@/components/ui";
import type { Posting } from "@/lib/applications";
import type { CurrentUser } from "@/lib/current-user";
import { POSTINGS_HREF, SAVE_POSTING_HREF } from "@/lib/routes";

/**
 * The postings page (/postings, BIG-305): the postings list under its heading, with Save posting on
 * the heading's right on wide screens; on a phone the header's floating + has it. There is no filter,
 * sort, or count line. The route loads the postings; the Pages/Postings stories pass fixed ones.
 */
export function PostingsPage({ user, postings }: { user: CurrentUser; postings: Posting[] }) {
  return (
    <PostingsLayout header={<AppHeader user={user} current={POSTINGS_HREF} />}>
      <PostingsList postings={postings} />
    </PostingsLayout>
  );
}

/** The page with skeleton rows where the postings go; the heading and Save posting don't wait on them. */
export function PostingsPageSkeleton() {
  return (
    <LoadingRegion label="Loading your postings…">
      <PostingsLayout header={<AppHeader current={POSTINGS_HREF} />}>
        <Card edge="line" className="flex flex-col gap-5 p-5 sm:p-7">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex flex-col gap-2">
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="h-4 w-64 max-w-full" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </Card>
      </PostingsLayout>
    </LoadingRegion>
  );
}

/** The heading and Save posting over the card, shared by the page and its skeleton so they can't drift apart. */
function PostingsLayout({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <>
      {header}
      <main id="main" className="py-8 sm:pb-16">
        <Container className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <h1 className="m-0 type-page-title text-heading">Postings</h1>
            {/* The header's + is the brand add, so this one is secondary (buttons.md, Action Hierarchy). */}
            <Button asChild variant="secondary" className="max-sm:hidden">
              <Link href={SAVE_POSTING_HREF}>
                <Bookmark className="size-4" aria-hidden />
                Save posting
              </Link>
            </Button>
          </div>
          {children}
        </Container>
      </main>
      <AppFooter />
    </>
  );
}
