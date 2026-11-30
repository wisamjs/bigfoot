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
import { ShortDay } from "@/features/applications/application-when/application-when";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";
import { SampleBadge } from "@/features/applications/sample-badge/sample-badge";
import { locationText, postingHost, type ShortlistedApplication } from "@/lib/applications";
import { applicationHref } from "@/lib/routes";

/**
 * The Shortlist (GLOSSARY.md, BIG-285), above the applications table: the job seeker's Shortlisted
 * applications, newest first, each with its company and role, location, when it was shortlisted, its
 * job posting, and Mark applied. A row opens its application page from anywhere on it; the posting
 * and Mark applied sit above that link. On a phone each row stacks, Mark applied last. Outside the
 * table's progress filter, sort, and counts, and not shown at all while there are none.
 */
export function ShortlistCard({ shortlist }: { shortlist: ShortlistedApplication[] }) {
  const headingId = useId();
  if (shortlist.length === 0) return null;
  return (
    <Card edge="line" asChild>
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-1 p-5 sm:p-7">
        <div className="flex items-center gap-2.5">
          <h2 id={headingId} className="m-0 type-section text-heading">
            Shortlist
          </h2>
          <Badge tone="neutral">
            {shortlist.length}
            <span className="sr-only"> {shortlist.length === 1 ? "role" : "roles"} to apply to</span>
          </Badge>
        </div>
        <ItemGroup>
          {shortlist.map((app) => (
            <ShortlistRow key={app.id} app={app} />
          ))}
        </ItemGroup>
      </section>
    </Card>
  );
}

function ShortlistRow({ app }: { app: ShortlistedApplication }) {
  const location = locationText(app);
  const host = postingHost(app.posting_url);
  return (
    <Item variant="divided" asChild className="flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
      <li data-application-id={app.id}>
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
              Shortlisted <ShortDay at={app.created_at} />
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
                  <span className="sr-only"> (job posting, opens in a new tab)</span>
                </ExternalLink>
              </>
            )}
          </p>
        </ItemContent>
        <ItemActions className="relative z-10 self-start sm:self-center">
          <MarkApplied app={app} />
        </ItemActions>
      </li>
    </Item>
  );
}
