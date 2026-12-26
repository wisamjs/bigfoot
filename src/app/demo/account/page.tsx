import type { Metadata } from "next";
import { DemoAccount } from "@/features/demo";
import { API_URL } from "@/lib/api";

export const metadata: Metadata = {
  title: "Account · Bigfoot Demo",
};

/** The access tokens card shows the API's address for scripts, which a Demo token works on no more than anywhere. */
export default function Page() {
  return <DemoAccount apiUrl={API_URL} />;
}
