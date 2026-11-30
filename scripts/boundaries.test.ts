// The import boundaries in eslint.config.mjs (CODING_STANDARDS.md, "Where code goes") still bite:
// each case lints one import as if it were the whole of a real file in the folder under test, and
// checks whether boundaries/dependencies reports it. Without this, a config typo could quietly
// allow everything.
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const eslint = new ESLint();

// Real files, so the TypeScript project service can parse them; only their text is replaced.
const IN = {
  ui: "src/components/ui/badge/badge.tsx",
  shared: "src/components/shared/date-tile/date-tile.tsx",
  lib: "src/lib/calendar.ts",
  app: "src/app/page.tsx",
  applications: "src/features/applications/category-badge/category-badge.tsx",
  auth: "src/features/auth/auth-card/auth-card.tsx",
  home: "src/features/home/home-card/home-card.tsx",
  journey: "src/features/journey/link-gone/link-gone.tsx",
  landing: "src/features/landing/hero/hero.tsx",
  shell: "src/features/shell/app-footer/app-footer.tsx",
  authTest: "src/features/auth/auth-card/auth-card.test.tsx",
  applicationsStory: "src/features/applications/application-list/application-list.stories.tsx",
  server: "src/proxy.ts",
};

async function blocked(from: string, source: string) {
  const [result] = await eslint.lintText(`import * as probe from "${source}";\nexport { probe };\n`, { filePath: from });
  expect(result.messages.filter((message) => message.fatal)).toEqual([]);
  return result.messages.some((message) => message.ruleId === "boundaries/dependencies");
}

describe("import boundaries", () => {
  // The first lint starts the TypeScript project service, which takes over 10s on a cold CI
  // runner; after that each case takes about 100ms.
  beforeAll(async () => {
    await eslint.lintText("", { filePath: IN.ui });
  }, 60_000);

  it.each([
    [IN.ui, "@/lib/applications"],
    [IN.ui, "@/features/auth"],
    [IN.ui, "@/app/actions"],
    [IN.lib, "@/components/ui"],
    [IN.auth, "@/features/landing"],
    [IN.applications, "@/features/home"],
    [IN.auth, "@/app/page"],
    [IN.auth, "@/test/applications"],
    [IN.applicationsStory, "@/features/home"],
    [IN.ui, "@/auth"],
    [IN.auth, "@/auth"],
    // Shared components sit under every feature, so they can't reach one, or a route or an action (BIG-282).
    [IN.ui, "@/components/shared"],
    [IN.shared, "@/features/applications"],
    [IN.shared, "@/features/shell"],
    [IN.shared, "@/app/actions"],
    [IN.shared, "@/auth"],
    // What a second feature needs moves to shared rather than adding a link.
    [IN.journey, "@/features/applications"],
    [IN.shell, "@/features/auth"],
  ])("stop %s importing %s", async (from, source) => {
    expect(await blocked(from, source)).toBe(true);
  });

  it.each([
    [IN.ui, "@/components/ui/button/button"],
    [IN.ui, "@/hooks/use-is-client"],
    [IN.ui, "@/lib/format"],
    [IN.ui, "@/lib/calendar"],
    [IN.auth, "@/components/ui"],
    [IN.auth, "@/app/actions"],
    [IN.home, "@/features/applications"],
    [IN.landing, "@/features/auth"],
    [IN.shared, "@/components/ui"],
    [IN.shared, "@/components/shared/status-tone/status-tone"],
    [IN.shared, "@/hooks/use-is-client"],
    [IN.shared, "@/lib/applications"],
    [IN.journey, "@/components/shared"],
    [IN.app, "@/components/shared"],
    [IN.app, "@/features/home"],
    [IN.authTest, "@/test/applications"],
    [IN.applicationsStory, "@/test/applications"],
    [IN.lib, "@/auth"],
    [IN.app, "@/auth"],
    [IN.server, "@/lib/session"],
  ])("let %s import %s", async (from, source) => {
    expect(await blocked(from, source)).toBe(false);
  });

  it("flag a file in src that belongs to no element, such as a new top-level folder", async () => {
    // The file doesn't exist, so the TypeScript project service can't parse it; this rule needs
    // no types, so lint it without them, and without the one rule that refuses to run untyped.
    const untyped = new ESLint({
      overrideConfig: {
        languageOptions: { parserOptions: { projectService: false } },
        rules: { "@typescript-eslint/no-implied-eval": "off" },
      },
    });
    const [result] = await untyped.lintText("export const x = 1;\n", { filePath: "src/utils/probe.ts" });
    expect(result.messages.filter((message) => message.fatal)).toEqual([]);
    expect(result.messages.map((message) => message.ruleId)).toContain("boundaries/no-unknown-files");
  });
});
