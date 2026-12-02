"use client";

import { Fragment, type ComponentType, type ReactNode } from "react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui";
import { todayLocal } from "@/features/applications/local-datetime/local-datetime";
import { statusChoices, type StatusChange } from "@/features/applications/status-choices/status-choices";
import type { Application } from "@/lib/applications";

export type { StatusChange };

/** A menu's item, as the menu holding the choices draws it. */
type MenuItem = ComponentType<{ onSelect: () => void; children: ReactNode }>;

/**
 * The status choices (statusChoices), for a menu that holds them (the application page's Close… or
 * Edit outcome…, and ⋯), each drawn as that menu's `Item`. Picking one hands its change to `onPick`, which
 * saves it.
 */
export function StatusMenuItems({
  app,
  Item = DropdownMenuItem,
  onPick,
}: {
  app: Application;
  Item?: MenuItem;
  onPick: (change: StatusChange) => void;
}) {
  return (
    <>
      {statusChoices(app, todayLocal()).map(({ label, change, separated }) => (
        <Fragment key={label}>
          {separated && <DropdownMenuSeparator />}
          <Item onSelect={() => onPick(change)}>{label}</Item>
        </Fragment>
      ))}
    </>
  );
}
