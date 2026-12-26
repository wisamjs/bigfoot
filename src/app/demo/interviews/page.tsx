import type { Metadata } from "next";
import { DemoInterviews } from "@/features/demo";

export const metadata: Metadata = {
  title: "Interviews · Bigfoot Demo",
};

export default function Page() {
  return <DemoInterviews />;
}
