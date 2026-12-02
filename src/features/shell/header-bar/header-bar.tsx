import type { ReactNode } from "react";
import { cn } from "cn";
import { Container } from "@/components/ui";

/**
 * The bar across the top of signed-in pages and the journey: one 72 px line, sticky, on
 * the card colour with a line under it. What goes in it, left to right, is the page's.
 */
export function HeaderBar({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <header className={cn("sticky top-0 z-50 border-b border-line bg-card", className)}>
      <Container className="flex h-18 items-center gap-1 max-[359px]:px-3 sm:gap-3 lg:gap-8">{children}</Container>
    </header>
  );
}
