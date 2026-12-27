import type { Metadata } from "next";
import { DemoPostings } from "@/features/demo";

export const metadata: Metadata = {
  title: "Postings · Bigfoot Demo",
};

export default function Page() {
  return <DemoPostings />;
}
