import type { Metadata } from "next";
import { DemoJourneyPreview } from "@/features/demo";

export const metadata: Metadata = {
  title: "Preview your journey · Bigfoot Demo",
};

export default function Page() {
  return <DemoJourneyPreview />;
}
