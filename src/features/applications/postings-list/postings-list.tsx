"use client";

import Link from "next/link";
import {
  Button,
  Card,
  ExternalLink,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemLink,
  ItemTitle,
} from "@/components/ui";
import { MARKED_ROW_CLASSES, SampleBadge } from "@/components/shared";
import { ShortDay } from "@/features/applications/application-when/application-when";
import { useAddedApplication } from "@/features/applications/filtered-applications/applications-view";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { NoPostings } from "@/features/applications/no-applications/no-applications";
import { locationText, postingHost, type Posting } from "@/lib/applications";
import { postingHref } from "@/lib/routes";

/**
 * The postings list (GLOSSARY.md, BIG-305), the card on the postings page: the job seeker's postings,
 * newest first, each with its company and role, location, when it was saved, its posting link, and
 * Mark applied, which takes it off the list. A row opens its posting page from anywhere on it; the
 * posting link and Mark applied sit above that link. On a phone each row stacks, Mark applied last
 * and full width. The row just saved from Save posting is marked, as the applications list marks the
 * row just added. With none, Bigfoot and Save posting.
 */
export function PostingsList({ postings }: { postings: Posting[] }) {
  const added = useAddedApplication();
  return (
    <Card edge="line" asChild>
      <section aria-label="Postings" className="flex min-w-0 flex-col px-5 py-1 sm:px-7">
        {postings.length === 0 ? (
          <NoPostings />
        ) : (
          <ItemGroup>
            {postings.map((posting) => (
              <PostingRow key={posting.id} posting={posting} marked={posting.id === added} />
            ))}
          </ItemGroup>
        )}
      </section>
    </Card>
  );
}

/** A marked row's fill reaches past the card's text, so the row's content keeps its place. */
const MARKED_POSTING_ROW = `-mx-3 rounded-control px-3 ${MARKED_ROW_CLASSES}`;

function PostingRow({ posting: app, marked }: { posting: Posting; marked: boolean }) {
  const location = locationText(app);
  const host = postingHost(app.posting_url);
  return (
    <Item variant="divided" asChild className={`flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 ${marked ? MARKED_POSTING_ROW : ""}`}>
      <li data-posting-id={app.id}>
        <ItemContent>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <ItemTitle className="type-card-title group-hover/item:text-fg-brand-strong">
              <ItemLink asChild>
                <Link href={postingHref(app.id)} prefetch>
                  <span className="sr-only">Open </span>
                  {app.company}
                  <span className="sr-only">, {app.title}</span>
                </Link>
              </ItemLink>
            </ItemTitle>
            {app.is_sample && <SampleBadge />}
          </div>
          <ItemDescription className="mt-1">
            {app.title}
            {location && ` · ${location}`}
          </ItemDescription>
          <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 text-xs leading-4 text-body">
            <span>
              Saved <ShortDay at={app.created_at} />
            </span>
            {app.posting_url && host && (
              <>
                <span aria-hidden>·</span>
                <Button asChild variant="link" className="relative z-10 wrap-anywhere">
                  <ExternalLink href={app.posting_url}>
                    {host}
                    <span aria-hidden>↗</span>
                    <span className="sr-only"> (posting link, opens in a new tab)</span>
                  </ExternalLink>
                </Button>
              </>
            )}
          </p>
        </ItemContent>
        <ItemActions className="relative z-10 self-start max-sm:w-full sm:self-center">
          <MarkApplied posting={app} place="list" />
        </ItemActions>
      </li>
    </Item>
  );
}
