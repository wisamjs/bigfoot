"use client";

import { Fragment } from "react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { statusChoices, type StatusChange } from "@/features/applications/status-choices/status-choices";
import type { Application } from "@/lib/applications";

export type { StatusChange };

/**
 * The Change status choices (statusChoices), for a menu that holds them (the application page's Mark
 * done… and ⋯). Picking one hands its change to `onPick`, which saves it.
 */
export function StatusMenuItems({ app, onPick }: { app: Application; onPick: (change: StatusChange) => void }) {
  return (
    <>
      {statusChoices(app, todayLocal()).map(({ label, change, separated }) => (
        <Fragment key={label}>
          {separated && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={() => onPick(change)}>{label}</DropdownMenuItem>
        </Fragment>
      ))}
    </>
  );
}
