import type { Metadata } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/site-url";
import "@/app/globals.css";
import { ThemeScript } from "@/app/theme-script";
import { Button, Toaster } from "@/components/ui";

// Allo (allo-font, SIL OFL 1.1), self-hosted from the npm package so dev, smoke and build
// never reach a font CDN. The full variable font, so globals.css can set its roundness axis;
// one file covers every weight from 100 to 900.
const allo = localFont({
  variable: "--font-allo",
  src: [
    {
      path: "../../node_modules/allo-font/fonts/webfonts/AlloVariable.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
});

const title = "Bigfoot: job application tracker";
const description = "Job hunting can feel like chasing Bigfoot. Track your applications, organize your interviews, and find yours.";

// The icons and the shared-link preview images are files beside this one, made by
// scripts/app-icons.sh from docs/brand/mascot.png. Every page, a share link's journey included,
// shares this preview, so it never shows anything about a job seeker.
export const metadata: Metadata = {
  // Only main deploys (docs/runbooks/vercel.md), so preview images always point at Production.
  metadataBase: new URL(SITE_URL),
  title,
  description,
  appleWebApp: { title: "Bigfoot" },
  openGraph: { type: "website", siteName: "Bigfoot", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    // The theme script sets data-theme before React hydrates. data-scroll-behavior="smooth" has
    // Next.js scroll instantly on a page change, since globals.css scrolls smoothly for in-page
    // links: smoothly, a page Next.js kept from an earlier visit opened scrolled to its footer.
    <html lang="en" data-scroll-behavior="smooth" className={`${allo.variable} antialiased`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh font-sans">
        {/* First stop for Tab on every page. Each page's <main> has id="main". */}
        <Button asChild className="skip-link">
          <a href="#main">Skip to main content</a>
        </Button>
        {children}
        {/* A dialog route opened over the page, such as Add application; nothing otherwise. */}
        {modal}
        {/* Where toasts appear, such as Add application's confirmation. */}
        <Toaster />
      </body>
    </html>
  );
}
