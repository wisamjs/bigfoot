import { EXPORT_CONTENT_TYPES, exportFileName, type ExportFormat } from "@/lib/data-export";
import { demoSnapshot } from "@/lib/demo-store";
import { demoExport } from "@/lib/demo-views";

/** Download a copy of my data, in the Demo: the real export's file, built in the browser from the Demo's data. */
export function downloadDemo(format: ExportFormat) {
  const now = new Date();
  const { data, view } = demoSnapshot();
  const url = URL.createObjectURL(new Blob([demoExport(data, view, format, now)], { type: EXPORT_CONTENT_TYPES[format] }));
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFileName(format, now);
  link.click();
  URL.revokeObjectURL(url);
}
