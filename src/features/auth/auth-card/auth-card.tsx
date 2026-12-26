import Link from "next/link";
import { GoogleAuthButton } from "@/features/auth/auth-button/auth-button";
import { Button, Card } from "@/components/ui";
import { DEMO_HOME_HREF } from "@/lib/routes";
import { SignInNote } from "@/features/auth/sign-in-note/sign-in-note";

/**
 * The body of /sign-in and /sign-up: signing up and signing in are the same Google flow
 * (GLOSSARY.md, job seeker). `next` is where signing in returns to: the page a signed-out job
 * seeker tried to open.
 */
export function AuthCard({ next }: { next?: string }) {
  return (
    <Card className="mx-auto max-w-narrow p-8 text-center">
      <h1 className="m-0 mb-2 type-page-title text-heading">Welcome to Bigfoot</h1>
      <p className="m-0 mb-8 type-body text-body">Job hunting can feel like chasing Bigfoot. Let’s find yours.</p>
      <GoogleAuthButton size="xl" next={next}>
        Continue with Google
      </GoogleAuthButton>
      <Button asChild variant="secondary" size="xl" className="mt-4 w-full">
        <Link href={DEMO_HOME_HREF} aria-describedby="demo-note">
          Try the Demo
        </Link>
      </Button>
      <p id="demo-note" className="m-0 mt-2 type-meta text-body">
        The Demo uses made-up data that stays in this browser.
      </p>
      <SignInNote className="mt-6" />
    </Card>
  );
}
