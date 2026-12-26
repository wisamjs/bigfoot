"use client";

import { createContext, use, useMemo, type ReactNode } from "react";
import * as accountActions from "@/app/account/actions";
import { signOutAction } from "@/app/actions";
import * as applicationActions from "@/app/applications/actions";
import { lockAction, openJourneyAction } from "@/app/journey/[id]/actions";
import type { ExportFormat } from "@/lib/data-export";

/**
 * Every change a page can make, as the signed-in app makes it: its Server Actions. Spread from each
 * module, whose every export is an action, so a test that mocks a module with only the actions it
 * uses gives the rest as missing rather than failing.
 */
export const SERVER_ACTIONS = { ...applicationActions, ...accountActions, signOutAction, openJourneyAction, lockAction };

/** The changes a page can make: the Server Actions, or the Demo's own, which keep them in this browser. */
export type AppActions = typeof SERVER_ACTIONS;

/** What only the Demo (GLOSSARY.md) has: its reset, its data download, and whether its changes are kept. */
export type DemoControls = {
  /** Asks first, then puts back fresh made-up data. */
  requestReset: () => void;
  /** Downloads the Demo's data as the real export would, built in the browser. */
  download: (format: ExportFormat) => void;
  /** Whether changes outlast the tab: false when local storage is missing, blocked, or full. */
  persistent: boolean;
};

type AppMode = { actions: AppActions; demo: DemoControls | null };

const SIGNED_IN: AppMode = { actions: SERVER_ACTIONS, demo: null };
const AppModeContext = createContext<AppMode>(SIGNED_IN);

/**
 * Hands the pages under it the Demo's actions and controls in place of the Server Actions
 * (docs/adr/0015). Without it, as on every signed-in page, they get the Server Actions.
 */
export function AppModeProvider({ actions, demo, children }: AppMode & { children: ReactNode }) {
  const value = useMemo(() => ({ actions, demo }), [actions, demo]);
  return <AppModeContext value={value}>{children}</AppModeContext>;
}

/** The changes this page can make. */
export function useAppActions(): AppActions {
  return use(AppModeContext).actions;
}

/** The Demo's controls, or null outside the Demo. */
export function useDemo(): DemoControls | null {
  return use(AppModeContext).demo;
}
