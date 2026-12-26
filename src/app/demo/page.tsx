import { redirect } from "next/navigation";
import { DEMO_HOME_HREF } from "@/lib/routes";

export default function Page() {
  redirect(DEMO_HOME_HREF);
}
