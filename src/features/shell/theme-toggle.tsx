"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { chooseTheme, currentTheme } from "./theme";

/** Calls `onChange` whenever the mode on <html> changes: this toggle, another one, or the system. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Whether the page is in dark mode now. The server can't know, so it renders light until hydration. */
function useDarkMode() {
  return useSyncExternalStore(subscribe, () => currentTheme() === "dark", () => false);
}

function switchMode() {
  chooseTheme(currentTheme() === "dark" ? "light" : "dark");
}

/**
 * The header's light and dark mode switch (BIG-251): a moon in light mode, a sun in dark mode, and
 * pressed while dark. The icon follows `data-theme` through CSS, so it is right from the first
 * paint, before React knows the mode. On a phone the header hides it (`className`) and the Account
 * menu holds ThemeMenuItem instead (BIG-256).
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useDarkMode();

  return (
    <Button
      variant="tertiary"
      aria-label="Dark mode"
      aria-pressed={dark}
      className={`touch-target shrink-0 px-2.5 ${className}`}
      onClick={switchMode}
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
    </Button>
  );
}

/**
 * The same switch as a menu item, for the Account menu on a phone (BIG-256): "Dark mode", checked
 * while dark, saved in this browser as the toggle's choice is. The menu stays open, so the job
 * seeker sees the mode change under it.
 */
export function ThemeMenuItem() {
  const dark = useDarkMode();

  return (
    <DropdownMenuCheckboxItem
      checked={dark}
      onCheckedChange={switchMode}
      onSelect={(event) => event.preventDefault()}
    >
      Dark mode
    </DropdownMenuCheckboxItem>
  );
}
