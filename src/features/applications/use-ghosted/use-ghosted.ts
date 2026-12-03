"use client";

import { useMemo } from "react";
import { useToday } from "@/hooks/use-today";
import type { Application, Ghosted } from "@/lib/applications";
import { ghostedIn } from "@/lib/reports";

/**
 * Which of the job seeker's applications are Ghosted (GLOSSARY.md), on the viewer's day; null until
 * hydration, as the server can't know that day, so those rows show as Applied until then.
 */
export function useGhosted(applications: Application[]): Ghosted | null {
  const today = useToday();
  return useMemo(() => (today ? ghostedIn(applications, today) : null), [applications, today]);
}
