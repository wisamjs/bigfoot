import { Lock } from "lucide-react";
import { Card } from "@/components/ui";
import type { ReactNode } from "react";
import { Wordmark } from "@/features/shell";

/**
 * The frame of a share link's pages before the journey (BIG-197): the wordmark over one centred
 * card, and "Private, view-only link" at the foot. Not a link home: a viewer has no account here.
 * `art` is the page's own Bigfoot (BIG-229), placed against the card: each page brings its own pose,
 * positioned absolutely so the card and its text never move.
 */
export function ShareLinkFrame({ children, art }: { children: ReactNode; art?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-center px-4 pt-10 pb-8 sm:pt-14">
        <Wordmark mark="bigfoot" />
      </header>
      <main id="main" className="flex-1 px-4">
        <Card edge="brand" className="relative mx-auto flex max-w-narrow flex-col items-center p-6 text-center sm:p-8">
          {children}
          {art}
        </Card>
      </main>
      <footer className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-body">
        <Lock className="size-4" aria-hidden />
        Private, view-only link
      </footer>
    </div>
  );
}
