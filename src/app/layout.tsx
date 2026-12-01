import type { Metadata } from "next";
import localFont from "next/font/local";
import { ThemeScript } from "@/features/shell";
import { SITE_URL } from "@/lib/site-url";
import "@/app/globals.css";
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

// The browser-tab icons (favicon.ico, icon.png), the home-screen icons (apple-icon.png, and
// manifest.ts from src/lib/web-app-manifest.ts), and the
// shared-link preview (opengraph-image.png, twitter-image.png) are files beside this one;
// scripts/app-icons.sh makes the images from docs/brand/mascot.png. A share link's journey names
// its Home Screen icon for the job seeker (BIG-298). Every page, a share link's journey included,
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
    // The theme script sets data-theme on <html> before React hydrates (BIG-251).
    // data-scroll-behavior="smooth" has Next.js scroll instantly when the page changes, since
    // globals.css scrolls smoothly for in-page links. Smoothly, a page Next.js kept from an earlier
    // visit opened scrolled to its footer (BIG-268).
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
        {/* A dialog route opened over the page, such as Add application (BIG-283); nothing otherwise. */}
        {modal}
        {/* Where toasts appear, such as Add application's "Added Northwind Labs". */}
        <Toaster />
      </body>
    </html>
  );
}
