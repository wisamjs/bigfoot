import Link from "next/link";
import { Button } from "@/components/ui";

/** Shown with the sign-in buttons: what signing in agrees to, and what Google shares. */
export function SignInNote({ className = "" }: { className?: string }) {
  return (
    <p className={`m-0 type-meta text-body ${className}`}>
      By continuing, you agree to our{" "}
      <Button asChild variant="inline">
        <Link href="/terms">Terms</Link>
      </Button>{" "}
      and acknowledge our{" "}
      <Button asChild variant="inline">
        <Link href="/privacy">Privacy Policy</Link>
      </Button>
      . Signing in with Google shares your name, email, and photo with Bigfoot.
    </p>
  );
}
