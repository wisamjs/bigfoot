import { Link } from "@/components/shared";
import { Button, Container } from "@/components/ui";

// Legal links for signed-in pages, which are too busy for the landing Footer.
const links = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Accessibility", href: "/accessibility" },
];

export function AppFooter() {
  return (
    // Under 1024 px, room under the links for the header's floating +, so it never covers them.
    <footer className="border-t border-line py-6 max-lg:pb-24">
      <Container>
        <ul className="m-0 flex list-none flex-wrap justify-end gap-6 p-0 type-meta text-body">
          {links.map((link) => (
            <li key={link.href}>
              <Button asChild variant="muted" className="touch-target">
                <Link href={link.href}>{link.label}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </Container>
    </footer>
  );
}
