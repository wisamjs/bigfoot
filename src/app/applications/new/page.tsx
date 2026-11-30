import { redirect } from "next/navigation";

// Add application has no page of its own (BIG-283): followed from a page, src/app/@modal opens it
// as a dialog over that page. Opened directly (a bookmark, a refresh with it open), this sends the
// job seeker to the applications list, where Add application opens it.
export default function Page() {
  redirect("/applications");
}
