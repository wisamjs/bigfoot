import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "cn";
import { TableCell, TableRow } from "@/components/ui";
import { SampleBadge } from "@/components/shared/sample-badge/sample-badge";

/**
 * On a phone, each row stacks everything in its first cell (BIG-195), so progress and Next have no
 * column; location gives way on a narrow screen until md. The tables' column headers use these too.
 */
export const locationCellClasses = "hidden md:table-cell";
export const progressCellClasses = "hidden sm:table-cell";
export const nextCellClasses = "hidden sm:table-cell";

/** The look of the row just added (BIG-283), here and in the postings list (BIG-305): a soft brand fill inside a brand-tinted ring. */
export const MARKED_ROW_CLASSES = "bg-brand-softer ring-2 ring-line-brand-subtle ring-inset";

/** The applications list's own columns, which the journey's Where things stand doesn't have. */
type ListColumns = {
  /** The application's id, on the row for tests to find it by. */
  id: string;
  /** The Location column's words, or a dash with none. On a phone, after the role. */
  location: string | null;
  /** The application's page: the company becomes a link whose area covers the row, and a chevron ends it. */
  href?: string;
  /** The application just added (BIG-283): a soft brand fill and ring. */
  marked?: boolean;
};

type Props = {
  company: string;
  title: string;
  /** A sample application (GLOSSARY.md): the Sample badge after the role. */
  sample?: boolean;
  /** Progress in its column from `sm` up, and on a phone's stacked row. */
  progress: ReactNode;
  phoneProgress: ReactNode;
  /** Next in its column from `sm` up, and on a phone's stacked row. */
  next: ReactNode;
  phoneNext: ReactNode;
  /** The applications list's row: a Location column and a chevron column. Without it, the journey's. */
  list?: ListColumns;
};

/**
 * One application in a table, as the applications list and the journey's Where things stand draw
 * it: the company over the role, then progress and Next. On a phone the row stacks into its first
 * cell: company, role, progress, then Next (BIG-195); from `sm` up, progress and Next have columns.
 * The company is the row's heaviest text (BIG-259). Only the applications list's rows (`list`) have
 * a location, can open their application, and can be the one just added, so neither a plain row
 * with a chevron nor a marked journey row can be described.
 */
export function ApplicationTableRow({ company, title, sample = false, progress, phoneProgress, next, phoneNext, list }: Props) {
  const href = list?.href;
  return (
    <TableRow
      data-application-id={list?.id}
      // relative: the company link's ::after covers the whole row.
      className={rowClasses(list)}
    >
      <TableCell>
        <p className="m-0 text-sm leading-5 font-semibold text-heading">
          {href ? <RowLink href={href} company={company} title={title} /> : company}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-xs leading-4 text-body">
            {title}
            {list?.location && <span className="sm:hidden"> · {list.location}</span>}
          </p>
          {sample && <SampleBadge />}
        </div>
        <div className="mt-2 flex flex-col gap-1.5 sm:hidden">
          {phoneProgress}
          {phoneNext}
        </div>
      </TableCell>
      <TableCell className={progressCellClasses}>{progress}</TableCell>
      <TableCell className={nextCellClasses}>{next}</TableCell>
      {list && <ListCells list={list} />}
    </TableRow>
  );
}

/** A link row lights up on hover; the one just added is marked. */
function rowClasses(list: ListColumns | undefined) {
  return cn("group relative", list?.href && "cursor-pointer transition-colors hover:bg-card-strong", list?.marked && MARKED_ROW_CLASSES);
}

/** The applications list's Location column and the chevron saying a link row opens. */
function ListCells({ list }: { list: ListColumns }) {
  return (
    <>
      <TableCell className={`${locationCellClasses} text-sm text-heading`}>
        {list.location ?? <span className="text-body-subtle">—</span>}
      </TableCell>
      <TableCell className="w-px pl-0 text-right sm:pl-0">
        {list.href && (
          <ChevronRight
            aria-hidden
            className="size-4 text-body-subtle transition group-focus-within:text-heading group-hover:translate-x-0.5 group-hover:text-heading"
          />
        )}
      </TableCell>
    </>
  );
}

/** Stretched link: its ::after covers the row, so the whole row opens the application. */
function RowLink({ href, company, title }: { href: string; company: string; title: string }) {
  return (
    <Link
      href={href}
      // The application page depends on the URL, so only a link that asks is prefetched (BIG-161).
      prefetch
      className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand"
    >
      <span className="sr-only">Open </span>
      {company}
      <span className="sr-only">, {title}</span>
    </Link>
  );
}
