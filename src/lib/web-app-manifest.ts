import type { MetadataRoute } from "next";

// What every web app manifest shares: how Bigfoot looks on a Home Screen. scripts/app-icons.sh makes
// the icons from docs/brand/mascot.png; the colours are --mauve-50 (--surface) in src/app/globals.css.
// The job seeker's manifest is src/app/manifest.ts; each share link has its own (BIG-298).

const APPEARANCE = {
  display: "standalone",
  background_color: "#faebf1",
  theme_color: "#faebf1",
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  ],
} satisfies MetadataRoute.Manifest;

/** The job seeker's Bigfoot, which opens the landing page (or Home, once signed in). */
export const JOB_SEEKER_MANIFEST: MetadataRoute.Manifest = {
  name: "Bigfoot: job application tracker",
  short_name: "Bigfoot",
  description: "Track every application, interview and follow-up in one place.",
  start_url: "/",
  ...APPEARANCE,
};

/** A share link's Bigfoot, "Wisam’s Bigfoot", which always opens that link's journey at `path`. */
export function shareLinkManifest(name: string, path: string): MetadataRoute.Manifest {
  return { name, short_name: name, start_url: path, scope: path, ...APPEARANCE };
}
