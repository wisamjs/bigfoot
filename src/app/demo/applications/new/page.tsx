import { redirect } from "next/navigation";
import { DEMO_BASE } from "@/lib/routes";

// As src/app/applications/new/page.tsx: followed from a Demo page, src/app/@modal opens Add application
// as a dialog; opened directly, it sends the visitor to the Demo's applications list.
export default function Page() {
  redirect(`${DEMO_BASE}/applications`);
}
