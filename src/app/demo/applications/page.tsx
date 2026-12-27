import type { Metadata } from "next";
import { DemoApplications } from "@/features/demo";

export const metadata: Metadata = {
  title: "Applications · Bigfoot Demo",
};

export default function Page() {
  return <DemoApplications />;
}
