import { useId, type ReactNode } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui";

/**
 * A chart's card, on Reports and the journey: its title, a line under it, the chart, and a note on
 * what it says.
 */
export function ChartCard({ title, meta, note, children }: { title: string; meta: string; note?: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <Card edge="brand" asChild>
      <section aria-labelledby={titleId} className="flex min-w-0 flex-col">
        <CardHeader className="pb-0">
          <div className="flex flex-col gap-0.5">
            <CardTitle id={titleId} className="type-card-title">
              {title}
            </CardTitle>
            <p className="m-0 type-meta text-body">{meta}</p>
          </div>
        </CardHeader>
        <div className="flex flex-col gap-4 px-4 pt-4 pb-5 sm:px-6 sm:pb-6">
          {children}
          {note && <p className="m-0 text-sm text-body">{note}</p>}
        </div>
      </section>
    </Card>
  );
}
