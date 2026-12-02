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

// Server Actions run on the server, so stories use the succeeding spies in each module's __mocks__.
// URL state is set with `parameters.nextjs.navigation.query`: Storybook's router ignores
// history.replaceState, so a click that changes the URL renders nothing new.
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
  // An empty sessionStorage per story, so a view one story remembers (back-links.tsx) can't leak
  // into the next story's links when the test runner shares a browser. A fixed `parameters.now`
  // keeps relative dates from drifting (fixed-now.ts).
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
    // 640 px (`sm`), 1023 px, the sidebar's 1024 px, and a large laptop, 1440 px, that the shell is
    // checked at.
    viewport: {
      options: {
        ...MINIMAL_VIEWPORTS,
        phone: { name: "Phone (375 px)", styles: { width: "375px", height: "667px" }, type: "mobile" },
        narrowWide: { name: "Narrowest wide screen (640 px)", styles: { width: "640px", height: "800px" }, type: "tablet" },
        belowSidebar: { name: "Widest header (1023 px)", styles: { width: "1023px", height: "800px" }, type: "tablet" },
        sidebar: { name: "Narrowest sidebar (1024 px)", styles: { width: "1024px", height: "800px" }, type: "desktop" },
        wide: { name: "Large laptop (1440 px)", styles: { width: "1440px", height: "900px" }, type: "desktop" },
      },
    },
    layout: "padded",
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    a11y: {
      // Violations fail `npm run test-storybook` and CI, not only the panel.
      test: "error",
      // The same WCAG 2.2 AA and best-practice tags as e2e/a11y-checks.mts and src/test/setup.ts.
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
