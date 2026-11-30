// Adding an application goes to the applications list (BIG-283). A slot keeps its last page when
// the address changes by router.push unless the new address matches something in it, so the list's
// address holds nothing here, and the dialog closes (Next.js docs, parallel routes, "Modals").
export default function Page() {
  return null;
}
