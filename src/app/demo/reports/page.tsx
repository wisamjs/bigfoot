import type { Metadata } from "next";
import { DemoReports } from "@/features/demo";

export const metadata: Metadata = {
  title: "Reports · Bigfoot Demo",
};

export default function Page() {
  return <DemoReports />;
}
