"use client";

import { useEffect, type RefObject } from "react";

/** Makes inert what is beside `node`, except scripts and overlays, and returns what it changed. */
function makeSiblingsInert(node: Element) {
  const made: Element[] = [];
  for (const sibling of node.parentElement?.children ?? []) {
    if (sibling === node || sibling.hasAttribute("inert") || sibling.matches("script, [data-slot$='-overlay']")) continue;
    sibling.setAttribute("inert", "");
    made.push(sibling);
  }
  return made;
}

/** Makes everything outside `from`'s parent inert, from its level up to <body>. */
function makeOutsideInert(from: HTMLElement | null) {
  const made: Element[] = [];
  for (let node = from?.parentElement; node && node !== document.body; node = node.parentElement) {
    made.push(...makeSiblingsInert(node));
  }
  return made;
}

/**
 * While mounted, makes everything outside the element holding `ref` inert, as a native modal
 * <dialog> does, and gives it back on unmount. Radix's modal layers (Dialog, Select) only hide the
 * page with aria-hidden, which leaves it, and their focus guards, focusable inside an aria-hidden
 * region (axe's aria-hidden-focus). Backdrops stay live so a click on one still lands. Put `ref` on
 * a hidden element that is a direct child of the layer's content.
 */
export function useInertOutside(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let made: Element[] = [];
    let live = true;
    // After this commit's other effects, which add Radix's focus guards to <body>.
    queueMicrotask(() => {
      if (live) made = makeOutsideInert(ref.current);
    });
    return () => {
      live = false;
      made.forEach((el) => el.removeAttribute("inert"));
    };
  }, [ref]);
}
