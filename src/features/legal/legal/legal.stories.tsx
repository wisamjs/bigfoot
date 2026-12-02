import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { PRIVACY_CHANGES, PRIVACY_EFFECTIVE_DATE } from "@/lib/legal/privacy";
import { NARROW } from "@/test/pages";
import { ChangeLog, LegalContents, LegalHeader, LegalLink, LegalSection, legalList } from "@/features/legal/legal/legal";

// The shared pieces of the legal pages, put together as a short policy.

const SECTIONS = [
  { id: "what-we-collect", title: "What we collect" },
  { id: "changes", title: "Changes to this policy" },
] as const;

function Policy() {
  return (
    <article className="max-w-prose">
      <LegalHeader title="Privacy Policy" effective={PRIVACY_EFFECTIVE_DATE} />
      <LegalContents sections={SECTIONS} />
      <LegalSection id="what-we-collect" title="What we collect">
        <p>
          Your name, email, and photo from Google, and what you add. See <LegalLink href="/terms">the Terms</LegalLink>.
        </p>
        <ul className={legalList}>
          <li>
            <LegalLink href="https://example.com/subprocessor" alone>
              A subprocessor
            </LegalLink>
          </li>
        </ul>
      </LegalSection>
      <LegalSection id="changes" title="Changes to this policy">
        <ChangeLog changes={PRIVACY_CHANGES} />
      </LegalSection>
    </article>
  );
}

const meta = {
  component: Policy,
} satisfies Meta<typeof Policy>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "See what changed" })).toHaveAttribute("href", "#changes");
    const contents = within(canvas.getByRole("navigation", { name: "Contents" }));
    await expect(contents.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["#what-we-collect", "#changes"]);
    await expect(canvas.getByRole("region", { name: "What we collect" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 3, name: "Change log" })).toBeVisible();
    await expect(canvas.getAllByRole("listitem").length).toBeGreaterThan(PRIVACY_CHANGES.length);
  },
};

export const Phone: Story = {
  ...NARROW,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
