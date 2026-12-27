import type { Metadata } from "next";
import { DemoBanner, DemoProvider } from "@/features/demo";

// The Demo (GLOSSARY.md, docs/adr/0015): every signed-in page with made-up data kept in this
// browser. src/proxy.ts doesn't match /demo, and nothing here reads a session or calls the API.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Every Demo page draws its skeleton at once and fills in from local storage, so a navigation into the
// Demo is instant as it is; validating one stops at the pages that only redirect (/demo, Add application).
export const instant = false;

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <DemoProvider>
      <DemoBanner />
      {children}
    </DemoProvider>
  );
}
