import { Footprints } from "lucide-react";
import Link from "next/link";
import { HeaderBigfoot } from "@/components/shared";

/** What sits before the name: a bare footprint, or Bigfoot (the headers and share link pages, BIG-329). */
type Mark = "footprint" | "bigfoot";

/**
 * Text mark: job hunting is chasing Bigfoot. The footprint is Lucide's; the browser-tab icon is Bigfoot's face (scripts/app-icons.sh).
 * `compact` keeps only the mark below 768 px, where a busy header has no room for the name beside
 * its four pills (BIG-305);
 * the link around it must then carry an aria-label.
 */
export function Wordmark({ compact = false, mark = "footprint" }: { compact?: boolean; mark?: Mark }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight text-heading">
      <WordmarkMark mark={mark} />
      <span className={compact ? "max-md:sr-only" : undefined}>Bigfoot</span>
    </span>
  );
}

function WordmarkMark({ mark }: { mark: Mark }) {
  // Smaller on a phone, where the signed-in header holds two pills beside it (BIG-256).
  if (mark === "bigfoot") return <HeaderBigfoot className="h-10 w-auto sm:h-12" />;
  return <Footprints className="size-5 text-fg-brand" aria-hidden />;
}

/**
 * Bigfoot standing at a header's left, in the signed-in header, the phone's menu, and the journey
 * (BIG-329). With `home`, a link there ("Bigfoot home"); without, as for a viewer, who has no Home,
 * just the mark. `onClick` closes the phone's menu when the link is followed.
 */
export function HeaderMark({ home, onClick }: { home?: string; onClick?: () => void }) {
  const mark = <Wordmark compact mark="bigfoot" />;
  if (!home) return <span className="flex min-w-11 shrink-0">{mark}</span>;
  return (
    <Link href={home} aria-label="Bigfoot home" onClick={onClick} className="touch-target min-w-11 shrink-0 rounded-control">
      {mark}
    </Link>
  );
}
