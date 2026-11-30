import { GoogleAuthButton } from "@/features/auth/auth-button/auth-button";
import { Card } from "@/components/ui";
import { SignInNote } from "@/features/auth/sign-in-note/sign-in-note";

/**
 * The body of /sign-in and /sign-up. Both pages render it unchanged: signing up and signing in
 * are the same Google flow (GLOSSARY.md, job seeker). src/proxy.ts sends signed-in job seekers on to
 * /home (or to `next`) before either renders. `next` is where signing in returns to: the page a
 * signed-out job seeker tried to open.
 */
export function AuthCard({ next }: { next?: string }) {
  return (
    <Card className="mx-auto max-w-narrow p-8 text-center">
      <h1 className="m-0 mb-2 type-page-title text-heading">Welcome to Bigfoot</h1>
      <p className="m-0 mb-8 type-body text-body">Job hunting can feel like chasing Bigfoot. Let’s find yours.</p>
      <GoogleAuthButton size="xl" next={next}>
        Continue with Google
      </GoogleAuthButton>
      <SignInNote className="mt-6" />
    </Card>
  );
}
