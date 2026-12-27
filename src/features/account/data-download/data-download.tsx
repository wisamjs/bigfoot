"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui";
import { useDemo } from "@/features/shell";
import { EXPORT_CONTENT_TYPES, type ExportFormat } from "@/lib/data-export";

/**
 * Download CSV or JSON: the export route's file; in the Demo, the same file built in the browser
 * from the Demo's data, as nothing there reaches Bigfoot.
 */
export function DataDownload({ format, label, hintId }: { format: ExportFormat; label: string; hintId: string }) {
  const demo = useDemo();
  const content = (
    <>
      <Download aria-hidden="true" className="size-4" />
      Download {label}
    </>
  );
  if (demo) {
    return (
      <Button variant="secondary" aria-describedby={hintId} onClick={() => demo.download(format)}>
        {content}
      </Button>
    );
  }
  return (
    <Button asChild variant="secondary">
      <a href={`/account/export?format=${format}`} download type={EXPORT_CONTENT_TYPES[format]} aria-describedby={hintId}>
        {content}
      </a>
    </Button>
  );
}
