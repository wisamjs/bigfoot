import type { Metadata } from "next";
import { DemoHome } from "@/features/demo";

export const metadata: Metadata = {
  title: "Home · Bigfoot Demo",
};

export default function Page() {
  return <DemoHome />;
}
