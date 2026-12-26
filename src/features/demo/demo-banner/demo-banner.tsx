"use client";

import { FlaskConical } from "lucide-react";
import { signInWithGoogle } from "@/app/actions";
import { Alert, Button, Container } from "@/components/ui";
import { useDemo } from "@/features/shell";

/** What the banner says the Demo keeps: in this browser, or only in this tab when local storage is unavailable. */
export function demoBannerText(persistent: boolean): string {
  return persistent
    ? "This is the Demo. Changes stay in this browser."
    : "This is the Demo. Changes won’t be kept after you close this tab.";
}

/**
 * Above every Demo page: what the Demo is, Sign in with Google, which starts the normal Google
 * flow, and Reset Demo. Inside a DemoProvider, which gives it Reset Demo's question.
 */
export function DemoBanner() {
  const demo = useDemo();
  return (
    <Alert variant="brand" layout="banner" asChild className="block">
      <aside aria-label="Demo">
        {/* One paragraph on a phone, which fits in two lines at 320 px; text and buttons side by side from 640 px. */}
        <Container className="py-2 text-sm max-sm:px-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1 sm:text-base">
          <p className="m-0 inline font-medium sm:flex sm:items-center sm:gap-2">
            <FlaskConical className="me-2 inline size-4 shrink-0 align-text-bottom sm:me-0" aria-hidden />
            {demoBannerText(demo?.persistent ?? true)}
          </p>
          <span className="ms-3 inline-flex gap-x-3 whitespace-nowrap sm:ms-0 sm:gap-x-4">
            <form action={signInWithGoogle} className="inline">
              <Button type="submit" variant="muted" className="touch-target inline-flex items-center font-medium">
                Sign in with Google
              </Button>
            </form>
            <Button variant="muted" className="touch-target inline-flex items-center font-medium" onClick={() => demo?.requestReset()}>
              Reset Demo
            </Button>
          </span>
        </Container>
      </aside>
    </Alert>
  );
}
