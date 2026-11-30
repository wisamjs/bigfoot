"use client";

import { useSyncExternalStore } from "react";

/** Below this, a smaller visual viewport is the browser's toolbar moving, not a keyboard. */
const KEYBOARD_MIN_HEIGHT = 120;

/** Where the on-screen keyboard leaves room: `bottom` px of the layout viewport it covers, `height` px left above it. */
export type KeyboardInset = { bottom: number; height: number };

type Viewport = Pick<VisualViewport, "height" | "offsetTop" | "scale">;

/**
 * The room the keyboard leaves, from the layout viewport's height and the visual viewport, or null
 * with no keyboard open. iOS Safari shrinks the visual viewport over the keyboard and may pan it down
 * the page (`offsetTop`), so the keyboard's top edge, in the layout viewport a fixed element is placed
 * in, is `offsetTop + height`. A pinch zoom (`scale` above 1) shrinks it too, and isn't a keyboard.
 */
export function keyboardInset(layoutHeight: number, viewport: Viewport): KeyboardInset | null {
  if (viewport.scale > 1 || layoutHeight - viewport.height < KEYBOARD_MIN_HEIGHT) return null;
  const bottom = Math.round(layoutHeight - viewport.offsetTop - viewport.height);
  return { bottom: Math.max(bottom, 0), height: Math.round(viewport.height) };
}

let last: KeyboardInset | null = null;

/** The same object while the room doesn't change, as useSyncExternalStore needs. */
function snapshot(): KeyboardInset | null {
  const viewport = window.visualViewport;
  const next = viewport ? keyboardInset(document.documentElement.clientHeight, viewport) : null;
  if (next?.bottom !== last?.bottom || next?.height !== last?.height) last = next;
  return last;
}

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

/**
 * The room the on-screen keyboard leaves (BIG-297), kept up to date as it opens, closes, or the page
 * pans under it; null with no keyboard, on the server, and before hydration. A bottom sheet sits on
 * the keyboard with it, so its title and the field being typed in stay in view.
 */
export function useKeyboardInset(): KeyboardInset | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
