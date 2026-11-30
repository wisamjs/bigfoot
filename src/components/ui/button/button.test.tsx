import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button/button";

describe("Button", () => {
  it("is a brand, base-size button that never submits a form by accident", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("btn", "btn-brand", "px-4", "text-sm");
  });

  it("takes a variant, a size and extra classes", () => {
    render(
      <Button type="submit" variant="danger" size="sm" className="w-full">
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toHaveClass("btn", "text-fg-danger", "px-3", "w-full");
  });

  it("styles its child instead with asChild, such as a link", () => {
    render(
      <Button asChild variant="tertiary">
        <a href="/sign-in">Sign in</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Sign in" });
    expect(link).toHaveClass("btn", "btn-tertiary");
    expect(link).not.toHaveAttribute("type");
  });

  it("is a text link with variant link: brand and underlined, with no button padding or rim", () => {
    render(<Button variant="link">Show month</Button>);
    const button = screen.getByRole("button", { name: "Show month" });
    expect(button).toHaveClass("text-fg-brand", "underline", "touch-target");
    expect(button).not.toHaveClass("btn");
    expect(button.className).not.toMatch(/\bp[xy]-/);
  });

  it("is a link in a sentence with variant inline, and a footer's link with variant muted, neither sized nor a touch target", () => {
    render(
      <>
        <Button asChild variant="inline">
          <a href="/terms">Terms</a>
        </Button>
        <Button asChild variant="muted">
          <a href="/privacy">Privacy Policy</a>
        </Button>
      </>,
    );
    const inline = screen.getByRole("link", { name: "Terms" });
    expect(inline).toHaveClass("text-fg-brand", "underline", "hover:no-underline", "focus-visible:outline-brand");
    const muted = screen.getByRole("link", { name: "Privacy Policy" });
    expect(muted).toHaveClass("underline", "hover:text-heading", "focus-visible:outline-brand");
    expect(muted).not.toHaveClass("text-fg-brand");
    for (const link of [inline, muted]) {
      expect(link.className).not.toMatch(/\b(?:btn|touch-target|font-medium|p[xy]-\S+|text-(?:sm|base))(?:\s|$)/);
    }
  });

  it("lets a caller's class win over a default", () => {
    render(<Button className="px-2.5">Remove</Button>);
    const button = screen.getByRole("button", { name: "Remove" });
    expect(button).toHaveClass("px-2.5");
    expect(button).not.toHaveClass("px-4");
  });
});
