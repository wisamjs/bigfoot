import { Fragment, type ReactNode } from "react";

/**
 * Parts on one line with " · " between them: "Notion · Full-stack Engineer · Fri, Nov 20 ·
 * 11:00 AM". Each part is named by its key, in order. Parts that are false, null, undefined, or
 * empty are left out with their dot, so no line starts or ends with one (BIG-239), and when none
 * is left there is nothing at all. `dotted` in `@/lib/format` does the same for plain text.
 */
export function DotList({ parts, className }: { parts: Record<string, ReactNode>; className?: string }) {
  const shown = Object.entries(parts).filter(([, part]) => part !== false && part !== null && part !== undefined && part !== "");
  if (shown.length === 0) return null;
  return (
    <span className={className}>
      {shown.map(([key, part], i) => (
        <Fragment key={key}>
          {i > 0 && " · "}
          {part}
        </Fragment>
      ))}
    </span>
  );
}
