import { Footprints } from "lucide-react";
import { HeaderBigfoot } from "@/components/shared";

/** What sits before the name: a bare footprint, the footprint on a rounded tile (the journey header, BIG-173), or Bigfoot (the signed-in header). */
type Mark = "footprint" | "tile" | "bigfoot";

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
  const footprint = <Footprints className="size-5 text-fg-brand" aria-hidden />;
  if (mark === "tile") return <span className="grid size-8 place-items-center rounded-control bg-card-strong">{footprint}</span>;
  return footprint;
}
