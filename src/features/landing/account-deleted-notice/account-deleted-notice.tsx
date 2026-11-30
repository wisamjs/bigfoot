import { CircleCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Container } from "@/components/ui";

/**
 * Shown on the landing page after a job seeker deletes their account (ACCOUNT_DELETED_PATH).
 * Reads searchParams, so it renders inside a <Suspense> boundary and the rest of the page stays
 * in the static shell.
 */
export async function AccountDeletedNotice({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  if ((await searchParams).account !== "deleted") return null;
  return (
    <Container className="pt-8">
      {/* eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> allows only phrasing content, and this notice holds paragraphs. */}
      <Alert variant="success" role="status">
        <CircleCheck aria-hidden />
        <AlertDescription>
          <AlertTitle>Your account is deleted</AlertTitle>
          <p>Your account and all of your applications are gone, and you’re signed out. Thanks for using Bigfoot.</p>
        </AlertDescription>
      </Alert>
    </Container>
  );
}
