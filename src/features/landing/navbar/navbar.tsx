"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { SignInNote } from "@/features/auth";
import { Button, Container } from "@/components/ui";
import { ThemeToggle, Wordmark } from "@/features/shell";
import { DEMO_HOME_HREF } from "@/lib/routes";

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface/80 backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-surface">
      <Container className="flex h-18 items-center justify-between">
        <a href="#top" aria-label="Bigfoot home" className="touch-target rounded-control">
          <Wordmark />
        </a>

        <div className="flex items-center gap-2 md:gap-3">
          <ThemeToggle />
          <Button asChild variant="tertiary" size="sm" className="hidden md:inline-flex">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild variant="secondary" size="sm" className="hidden md:inline-flex">
            <Link href={DEMO_HOME_HREF}>Try the Demo</Link>
          </Button>
          <Button asChild size="sm" className="hidden md:inline-flex">
            <Link href="/sign-up">Find your Bigfoot</Link>
          </Button>
          <Button
            variant="tertiary"
            className="size-11 p-0 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          </Button>
        </div>
      </Container>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-surface md:hidden">
          <Container className="py-6">
            <div className="flex gap-3">
              <Button asChild variant="tertiary" className="flex-1">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild className="flex-1">
                <Link href="/sign-up">Sign up</Link>
              </Button>
            </div>
            <SignInNote className="mt-4" />
          </Container>
        </div>
      )}
    </header>
  );
}
