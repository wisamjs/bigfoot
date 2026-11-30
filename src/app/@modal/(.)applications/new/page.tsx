import { AddApplicationDialog } from "@/features/applications";

// Add application followed from any page (BIG-283): /applications/new, intercepted, opens as a
// dialog over that page instead of leaving it. Opened directly, ../../../applications/new redirects.
export default function Page() {
  return <AddApplicationDialog />;
}
