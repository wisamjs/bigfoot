"use client";

import { CircleCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui";
import { DELETED_PARAM } from "@/lib/routes";

/**
 * "Interview deleted", once an application page opens after one of its interviews was deleted from
 * its own page (interviewDeletedHref). The status line is on the page from the start, empty, so screen readers
 * announce the text when it arrives. The search param then goes, so a refresh or a shared link
 * doesn't say it again.
 */
export function DeletedNotice() {
  const deleted = useSearchParams().get(DELETED_PARAM);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (deleted !== "interview") return;
    // After mount, so the live region exists before its text changes.
    const frame = requestAnimationFrame(() => {
      setMessage("Interview deleted");
      const url = new URL(window.location.href);
      url.searchParams.delete(DELETED_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    });
    return () => cancelAnimationFrame(frame);
  }, [deleted]);

  return (
    // The same <output> before and after the text arrives, so it stays one live region.
    <Alert variant="success" asChild className={message ? "items-center gap-2 font-medium [&>svg]:mt-0" : "sr-only"}>
      <output>
        {message && <CircleCheck aria-hidden />}
        {message}
      </output>
    </Alert>
  );
}
