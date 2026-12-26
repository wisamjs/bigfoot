import { Suspense } from "react";
import { AddApplicationDialog } from "@/features/applications";
import { DemoProvider } from "@/features/demo";

// As src/app/@modal/(.)applications/new: Add application as a dialog over a Demo page. The slot sits
// outside src/app/demo/layout.tsx, so the dialog gets the Demo's actions from a provider of its own.
export default function Page() {
  return (
    <DemoProvider>
      <Suspense>
        <AddApplicationDialog />
      </Suspense>
    </DemoProvider>
  );
}
