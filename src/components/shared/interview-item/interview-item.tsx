import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { Item, ItemActions, ItemContent, ItemDescription, ItemLink, ItemMedia, ItemTitle } from "@/components/ui";
import { DateTile, type DateTileTone } from "@/components/shared/date-tile/date-tile";

type Tile = {
  /** The interview's moment; null when Unscheduled ("TBD"). */
  at: string | null;
  tone?: DateTileTone;
  label?: "month" | "weekday";
  abandoned?: boolean;
};

type Common = {
  /** default: a row on its own (an agenda); compact: one short line, no tile. */
  variant?: "default" | "compact";
  tile?: Tile;
  /** Over the title, such as the time in a day's stack. */
  overline?: ReactNode;
  title: ReactNode;
  /** Beside the title, such as its category and Completed. */
  titleAside?: ReactNode;
  subtitle?: ReactNode;
  /** Over: the title steps down to body text. */
  past?: boolean;
  /** Before the mark at the row's end, such as the time or how far off it is. */
  end?: ReactNode;
  /**
   * Under the row, across its full width (under its end too), above the row's link, so its text can
   * be selected: a completed interview's notes. An element or null, never `false`, which would leave
   * an empty space under the row.
   */
  children?: ReactElement | null;
};

/** A row that opens the interview page from anywhere on it. */
type Linked = Common & {
  href: string;
  /**
   * The link's name after "Open interview: ", in full: the row's visible text is then hidden from
   * screen readers, as the name already says it. Without it, the name is the title, and the rest of
   * the row is read after it.
   */
  name?: string;
  /** The row's end: a chevron unless given (null for none). */
  mark?: ReactNode;
};

/** A row a viewer can only read (the journey): no link, so no name and no mark. */
type ReadOnly = Common & { href?: never; name?: never; mark?: never };

/**
 * One interview in a list, wherever Bigfoot lists them: its DateTile (or none, in an
 * InterviewDay, whose tile stands for the day), a line over its title, its title (with anything
 * beside it), a line under it, and its end. A linked row (`href`) opens the interview page from
 * anywhere on it through ItemLink, and ends in a chevron; a read-only one has neither.
 */
export function InterviewItem(props: Linked | ReadOnly) {
  const { variant = "default", tile, end, children } = props;
  const forEye = textForEye(props);
  const mark = rowMark(props);
  return (
    // group as well as group/item: a mark such as EditMark follows the row's hover through `group`.
    <Item variant={variant} asChild className={cn("group", children != null && "flex-wrap")}>
      <li>
        {tile !== undefined && <RowTile tile={tile} hidden={forEye} />}
        <RowContent {...props} />
        {(end != null || mark != null) && (
          <ItemActions aria-hidden={forEye}>
            {end}
            {mark}
          </ItemActions>
        )}
        {/* Its own line under the row (flex-wrap), spaced by the row's gap. */}
        {children != null && <div className="relative z-10 min-w-0 basis-full">{children}</div>}
      </li>
    </Item>
  );
}

/** With a full name, the row's text is for the eye only: hidden from screen readers. */
function textForEye(props: Linked | ReadOnly): true | undefined {
  return props.href !== undefined && props.name !== undefined ? true : undefined;
}

/** The line over the title, the title, and the line under it. */
function RowContent(props: Linked | ReadOnly) {
  const { overline, subtitle } = props;
  return (
    <ItemContent>
      {overline != null && (
        <span aria-hidden={textForEye(props)} className="text-sm font-bold text-body">
          {overline}
        </span>
      )}
      <RowTitle {...props} />
      {subtitle != null && <ItemDescription aria-hidden={textForEye(props)}>{subtitle}</ItemDescription>}
    </ItemContent>
  );
}

/** A linked row's end: its own mark, or a chevron; a read-only row has none. */
function rowMark(props: Linked | ReadOnly): ReactNode {
  if (props.href === undefined) return null;
  return props.mark === undefined ? <Chevron /> : props.mark;
}

function RowTile({ tile, hidden }: { tile: Tile; hidden: true | undefined }) {
  return (
    <ItemMedia aria-hidden={hidden}>
      <DateTile at={tile.at} tone={tile.tone} label={tile.label} abandoned={tile.abandoned} />
    </ItemMedia>
  );
}

/** The title, as the row's link when it has one, with anything beside it. */
function RowTitle(props: Linked | ReadOnly) {
  const { variant = "default", title, titleAside, past = false } = props;
  const className = cn(variant === "compact" && "font-normal", past && "text-body");
  const text =
    props.href === undefined ? (
      title
    ) : (
      <ItemLink asChild>
        <Link href={props.href}>
          <span className="sr-only">Open interview: {props.name}</span>
          {props.name === undefined ? title : <span aria-hidden>{title}</span>}
        </Link>
      </ItemLink>
    );
  if (titleAside == null) return <ItemTitle className={className}>{text}</ItemTitle>;
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <ItemTitle className={className}>{text}</ItemTitle>
      {titleAside}
    </div>
  );
}

/** The linked row's end, for the eye: it opens another page. */
function Chevron() {
  return (
    <ChevronRight aria-hidden className="size-4 shrink-0 text-body transition-transform duration-200 group-hover/item:translate-x-0.5" />
  );
}
