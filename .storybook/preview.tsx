import type { Preview } from "@storybook/nextjs-vite";
import { addons } from "storybook/preview-api";
import { sb } from "storybook/test";
import { themes } from "storybook/theming";
import { MINIMAL_VIEWPORTS } from "storybook/viewport";
import "../src/app/globals.css";
import { NOW } from "../src/test/pages";
import { fixNow } from "./fixed-now";
import { applyTheme } from "./theme";
import "./preview.css";

// Server Actions run on the server, so stories use the spies in each module's __mocks__ folder
// instead, which succeed. A story that needs another answer sets it in `beforeEach`:
// `mocked(updateApplicationAction).mockResolvedValue({ ok: false, error: "…" })`.
// State a component keeps in the URL (the interview calendar's month and day) is set with
// `parameters.nextjs.navigation.query`: Storybook's router doesn't follow history.replaceState, so
// a click that changes the URL renders nothing new. interview-calendar.stories.tsx shows how.
sb.mock(import("../src/app/actions.ts"));
sb.mock(import("../src/app/applications/actions.ts"));
sb.mock(import("../src/app/account/actions.ts"));
sb.mock(import("../src/app/journey/[id]/actions.ts"));
// Links built from the page's address (a share link) start with production's, not the test server's port.
sb.mock(import("../src/lib/site-origin.ts"));

// Pages with no stories (tokens.mdx) run no decorator: start dark, and follow the toolbar from the
// preview channel.
applyTheme();
addons
  .getChannel()
  .on("globalsUpdated", ({ globals }: { globals: Record<string, unknown> }) => applyTheme(globals.theme === "light" ? "light" : "dark"));

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Light or dark tokens",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "dark", title: "Dark", icon: "moon" },
          { value: "light", title: "Light", icon: "sun" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "dark" },
  // Every story starts with an empty sessionStorage, so a view one story remembers (back-links.tsx,
  // such as the applications list's `?progress=waiting`) can't leak into the next story's links when
  // the test runner shares a browser between them. Every story runs at `parameters.now` (an ISO
  // timestamp, NOW from src/test/pages.ts unless a story sets its own), so relative dates never
  // drift (fixed-now.ts). Story data is dated from NOW or on() too: ESLint rejects the real clock
  // in a story file, since a date built as the file loads is outside fixNow's reach.
  beforeEach: ({ parameters }) => {
    sessionStorage.clear();
    return typeof parameters.now === "string" ? fixNow(parameters.now) : undefined;
  },
  // The same classes src/app/layout.tsx puts on <html> and <body>.
  decorators: [
    (Story, context) => {
      applyTheme(context.globals.theme === "light" ? "light" : "dark");
      document.documentElement.classList.add("antialiased");
      document.body.classList.add("font-sans");
      return <Story />;
    },
  ],
  parameters: {
    now: NOW.toISOString(),
    docs: { theme: themes.dark },
    nextjs: { appDirectory: true },
    // Storybook's own, plus the 375 px phone every UI change is checked at (mobile1 is 320 px), and
    // the narrowest wide screen, 640 px (`sm`), and a large laptop, 1440 px, that the header is
    // checked at (BIG-272).
    viewport: {
      options: {
        ...MINIMAL_VIEWPORTS,
        phone: { name: "Phone (375 px)", styles: { width: "375px", height: "667px" }, type: "mobile" },
        narrowWide: { name: "Narrowest wide screen (640 px)", styles: { width: "640px", height: "800px" }, type: "tablet" },
        wide: { name: "Large laptop (1440 px)", styles: { width: "1440px", height: "900px" }, type: "desktop" },
      },
    },
    layout: "padded",
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    a11y: {
      // Violations fail `npm run test-storybook` and CI, not only the panel.
      test: "error",
      // The same WCAG 2.2 AA and best-practice tags as scripts/a11y.mjs and src/test/setup.ts.
      options: {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa", "best-practice"],
        },
      },
      // A story is a fragment, not a page: no landmarks, <h1>, title or lang to find.
      config: {
        rules: [
          { id: "region", enabled: false },
          { id: "landmark-one-main", enabled: false },
          { id: "page-has-heading-one", enabled: false },
        ],
      },
    },
  },
  tags: ["autodocs"],
};

export default preview;
