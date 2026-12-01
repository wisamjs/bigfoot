import { Fragment, type ReactNode } from "react";

/**
 * Parts on one line with dots between them, each named by its key. Empty parts are left out with
 * their dot, so no line starts or ends with one. `dotted` in `@/lib/format` does the same for text.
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
