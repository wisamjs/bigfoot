import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Features } from "@/features/landing/features/features";
import { Footer } from "@/features/landing/footer/footer";
import { Hero } from "@/features/landing/hero/hero";
import { Navbar } from "@/features/landing/navbar/navbar";
import { SignUpCall } from "@/features/landing/sign-up-call/sign-up-call";
import { AppFooter } from "@/features/shell";

// The sign-in buttons post to Server Actions, which need Auth.js and a request.
vi.mock("@/app/actions", () => ({ signInWithGoogle: vi.fn(), signOutAction: vi.fn() }));

/** The section a heading names, checking the heading labels it. */
function sectionNamedBy(level: number) {
  const heading = screen.getByRole("heading", { level });
  expect(heading).not.toBeEmptyDOMElement();
  return screen.getByRole("region", { name: heading.textContent! });
}

describe("landing sections", () => {
  it("Hero leads with the page's only h1 and the sign-up button", () => {
    render(<Hero />);
    sectionNamedBy(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Find your Bigfoot" })).toHaveAttribute("href", "/sign-up");
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  });

  it("Features is a section named by its h2, with an h3 per feature, sharing a journey last", () => {
    render(<Features />);
    const section = sectionNamedBy(2);
    expect(
      within(section)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Applications", "Interviews", "Interview calendar", "Share your journey"]);
  });

  it("SignUpCall is a section named by its h2, ending in the sign-up button", () => {
    render(<SignUpCall />);
    const section = sectionNamedBy(2);
    expect(within(section).getByRole("link", { name: "Find your Bigfoot" })).toHaveAttribute("href", "/sign-up");
  });

  it("Navbar's mobile menu shows the sign-in note with its buttons", async () => {
    render(<Navbar />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    // eslint-disable-next-line testing-library/no-node-access -- the menu has no role; the toggle names it only by id (aria-controls).
    expectSignInNote(document.getElementById("mobile-menu")!);
  });

  it("Footer heads each link column", () => {
    render(<Footer />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Company"]);
  });

  it("Footer links to the Privacy Policy, the Terms and the accessibility statement", () => {
    render(<Footer />);
    const company = screen.getByRole("navigation", { name: "Company" });
    expect(
      within(company)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/privacy", "/terms", "/accessibility"]);
  });
});

describe("AppFooter", () => {
  it("links signed-in pages to the Privacy Policy and the Terms", () => {
    render(<AppFooter />);
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  });
});

function expectSignInNote(container: HTMLElement) {
  const note = within(container).getByText(/By continuing, you agree to our/);
  expect(note).toHaveTextContent("By continuing, you agree to our Terms and acknowledge our Privacy Policy.");
  expect(within(note).getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  expect(within(note).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
}
