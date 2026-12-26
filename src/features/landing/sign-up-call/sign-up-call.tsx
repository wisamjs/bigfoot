import Link from "next/link";
import { Button, Container, Card } from "@/components/ui";
import { DoubleThumbsUpBigfoot } from "@/components/shared";
import { DEMO_HOME_HREF } from "@/lib/routes";

/** The landing page's last word before the footer: Bigfoot cheers the job seeker on to sign up. */
export function SignUpCall() {
  return (
    <section aria-labelledby="sign-up-call-title" className="py-16 md:py-24">
      <Container>
        <Card className="hero-atmosphere flex flex-col items-center gap-6 bg-surface px-6 py-10 text-center sm:px-10 md:flex-row md:gap-10 md:py-12 md:text-left">
          <DoubleThumbsUpBigfoot className="h-auto w-35 shrink-0 md:w-42" />
          <div className="flex w-full flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="sign-up-call-title" className="m-0 type-page-title text-heading">
                Ready to find yours?
              </h2>
              <p className="m-0 mt-4 max-w-prose type-lead text-body">
                Sign in with Google, add your first application, and let Bigfoot help you stay organized along the way.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-4 sm:w-auto sm:flex-row">
              <Button asChild size="xl">
                <Link href="/sign-up">Find your Bigfoot</Link>
              </Button>
              <Button asChild variant="secondary" size="xl">
                <Link href={DEMO_HOME_HREF}>Try the Demo</Link>
              </Button>
            </div>
          </div>
        </Card>
      </Container>
    </section>
  );
}
