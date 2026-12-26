import { ArrowLeft, Eye } from "lucide-react";
import { Link } from "@/components/shared";
import { Alert, Button, Container } from "@/components/ui";

/**
 * Above the job seeker's own preview of their journey: what this page is, and the way
 * back to the Account page.
 */
export function PreviewBanner() {
  return (
    <Alert variant="brand" layout="banner" asChild className="block">
      <aside aria-label="Preview">
        <Container className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 max-sm:px-4">
          <p className="m-0 flex items-center gap-2 font-medium">
            <Eye className="size-4 shrink-0" aria-hidden />
            This is what your viewers see.
          </p>
          <Button asChild variant="muted" className="touch-target inline-flex items-center gap-1.5 font-medium">
            <Link href="/account">
              <ArrowLeft className="size-4" aria-hidden />
              Account
            </Link>
          </Button>
        </Container>
      </aside>
    </Alert>
  );
}
