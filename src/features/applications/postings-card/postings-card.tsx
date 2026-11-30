"use client";

import { useId } from "react";
import Link from "next/link";
import {
  Badge,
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
import { MARKED_ROW_CLASSES } from "@/features/applications/application-row/application-row";
import { ShortDay } from "@/features/applications/application-when/application-when";
import { useAddedApplication } from "@/features/applications/filtered-applications/applications-view";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { SampleBadge } from "@/features/applications/sample-badge/sample-badge";
import { locationText, postingHost, type Posting } from "@/lib/applications";
import { applicationHref } from "@/lib/routes";

/**
 * The Postings card (GLOSSARY.md, BIG-304), above the applications table until postings get a tab of
 * their own (BIG-305): the job seeker's postings, newest first, each with its company and role,
 * location, when it was saved, its posting link, and Mark applied. A row opens its page from anywhere
 * on it; the posting link and Mark applied sit above that link. On a phone each row stacks, Mark
 * applied last. Outside the table's progress filter, sort, and counts, and not shown at all while
 * there are none. The row just saved from Save posting is marked, as the table marks the row just added.
 */
export function PostingsCard({ postings }: { postings: Posting[] }) {
  const headingId = useId();
  const added = useAddedApplication();
  if (postings.length === 0) return null;
  return (
    <Card edge="line" asChild>
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-1 p-5 sm:p-7">
        <div className="flex items-center gap-2.5">
          <h2 id={headingId} className="m-0 type-section text-heading">
            Postings
          </h2>
          <Badge tone="neutral">
            {postings.length}
            <span className="sr-only"> {postings.length === 1 ? "role" : "roles"} to apply to</span>
          </Badge>
        </div>
        <ItemGroup>
          {postings.map((posting) => (
            <PostingRow key={posting.id} posting={posting} marked={posting.id === added} />
          ))}
        </ItemGroup>
      </section>
    </Card>
  );
}

/** A marked row's fill reaches past the card's text, so the row's content keeps its place. */
const MARKED_POSTING_ROW = `-mx-3 rounded-control px-3 first:pt-5 ${MARKED_ROW_CLASSES}`;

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
                <Link href={applicationHref(app.id)} prefetch>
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
                <ExternalLink
                  href={app.posting_url}
                  className="relative z-10 font-medium text-fg-brand underline underline-offset-4 hover:text-fg-brand-strong"
                >
                  {host}
                  <span aria-hidden> ↗</span>
                  <span className="sr-only"> (posting link, opens in a new tab)</span>
                </ExternalLink>
              </>
            )}
          </p>
        </ItemContent>
        <ItemActions className="relative z-10 self-start sm:self-center">
          <MarkApplied posting={app} />
        </ItemActions>
      </li>
    </Item>
  );
}
