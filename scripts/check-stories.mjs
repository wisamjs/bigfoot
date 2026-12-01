#!/usr/bin/env node
// Every component has stories (CODING_STANDARDS.md, "Storybook shows the app as it is"): each
// .tsx in src/components/ui/*/, src/components/shared/*/, and src/features/*/*/ has <name>.stories.tsx beside it, or an entry
// below saying where else it is shown. Whether the stories cover a change's states is review's call.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PAGES } from "./pages.mjs";

/** Pieces drawn inside a larger component, shown through that component's stories. */
export const SHOWN_IN = {
  "src/components/ui/field/field-error.tsx": "src/components/ui/field/field.stories.tsx",
  "src/components/shared/sample-badge/sample-badge.tsx": "src/components/shared/application-table-row/application-table-row.stories.tsx",
  "src/features/applications/add-form-actions/add-form-actions.tsx":
    "src/features/applications/add-application-dialog/add-application-dialog.stories.tsx",
  "src/features/applications/application-dialogs/application-dialogs.tsx":
    "src/features/applications/interview-heading/interview-heading.stories.tsx",
  "src/features/applications/application-row/application-row.tsx":
    "src/features/applications/application-list/application-list.stories.tsx",
  "src/features/applications/application-when/application-when.tsx":
    "src/features/applications/application-list/application-list.stories.tsx",
  "src/features/applications/details-fields/details-fields.tsx":
    "src/features/applications/add-application-dialog/add-application-dialog.stories.tsx",
  "src/features/applications/details-form/details-form.tsx": "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/new-application-form/new-application-form.tsx":
    "src/features/applications/add-application-dialog/add-application-dialog.stories.tsx",
  "src/features/applications/category-badge/category-badge.tsx":
    "src/features/applications/interview-heading/interview-heading.stories.tsx",
  "src/features/applications/change-status-menu/change-status-menu.tsx":
    "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/filtered-applications/filtered-applications.tsx":
    "src/features/applications/applications-page/applications-page.stories.tsx",
  "src/features/applications/no-applications/no-applications.tsx":
    "src/features/applications/applications-page/applications-page.stories.tsx",
  "src/features/applications/progress-filter/progress-filter.tsx":
    "src/features/applications/applications-page/applications-page.stories.tsx",
  "src/features/applications/sort-menu/sort-menu.tsx": "src/features/applications/applications-page/applications-page.stories.tsx",
  "src/features/applications/editable-heading/editable-heading.tsx":
    "src/features/applications/interview-heading/interview-heading.stories.tsx",
  "src/features/applications/mark-applied/mark-applied.tsx": "src/features/applications/postings-list/postings-list.stories.tsx",
  "src/features/applications/application-header/application-header.tsx":
    "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/interview-list/interview-list.tsx":
    "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/interview-notes-form/interview-notes-form.tsx":
    "src/features/applications/interview-editor/interview-editor.stories.tsx",
  "src/features/applications/interview-row/interview-row.tsx":
    "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/interview-progress/interview-progress.tsx":
    "src/features/applications/application-editor/application-editor.stories.tsx",
  "src/features/applications/prep-look-back/prep-look-back.tsx": "src/features/applications/interview-editor/interview-editor.stories.tsx",
  "src/features/applications/round-nav/round-nav.tsx": "src/features/applications/interview-editor/interview-editor.stories.tsx",
  "src/features/applications/recently-viewed/recently-viewed.tsx":
    "src/features/applications/application-not-found/application-not-found.stories.tsx",
  "src/features/applications/unsaved-changes/unsaved-changes.tsx":
    "src/features/applications/interview-editor/interview-editor.stories.tsx",
  "src/features/journey/journey-applications/journey-applications.tsx": "src/features/journey/journey-view/journey-view.stories.tsx",
  "src/features/journey/journey-calendar/journey-calendar.tsx": "src/features/journey/journey-view/journey-view.stories.tsx",
  "src/features/journey/journey-header/journey-header.tsx": "src/features/journey/journey-view/journey-view.stories.tsx",
  "src/features/journey/journey-next-interview/journey-next-interview.tsx": "src/features/journey/journey-view/journey-view.stories.tsx",
  "src/features/landing/features/features.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/landing/footer/footer.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/landing/hero/hero.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/landing/hero-preview/hero-preview.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/landing/navbar/navbar.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/landing/sign-up-call/sign-up-call.tsx": "src/features/landing/landing-page/landing-page.stories.tsx",
  "src/features/journey/share-link-frame/share-link-frame.tsx": "src/features/journey/link-gone/link-gone.stories.tsx",
  "src/features/shell/account-menu/account-menu.tsx": "src/features/shell/app-header/app-header.stories.tsx",
  "src/features/shell/floating-add/floating-add.tsx": "src/features/shell/app-header/app-header.stories.tsx",
  "src/features/shell/header-bar/header-bar.tsx": "src/features/shell/app-header/app-header.stories.tsx",
  "src/features/shell/header-menu/header-menu.tsx": "src/features/shell/app-header/app-header.stories.tsx",
  "src/features/shell/phone-menu/phone-menu.tsx": "src/features/shell/app-header/app-header.stories.tsx",
  "src/features/shell/wordmark/wordmark.tsx": "src/features/shell/app-header/app-header.stories.tsx",
};

/**
 * Static page parts and page wrappers with no story: smoke and a11y open the page they're on
 * (scripts/pages.mjs). A component with states of its own belongs in SHOWN_IN or gets stories.
 */
export const ON_PAGE = {
  "src/features/applications/empty-add-application-link/empty-add-application-link.tsx": "/home",
  "src/features/applications/deleted-notice/deleted-notice.tsx": "/applications/[id]",
  "src/features/auth/auth-button/auth-button.tsx": "/sign-in",
  "src/features/auth/auth-card/auth-card.tsx": "/sign-in",
  "src/features/auth/sign-in-note/sign-in-note.tsx": "/sign-in",
  "src/features/landing/account-deleted-notice/account-deleted-notice.tsx": "/",
  "src/features/legal/legal/legal.tsx": "/privacy",
  "src/features/shell/app-footer/app-footer.tsx": "/home",
  "src/features/shell/prefetch-routes/prefetch-routes.tsx": "/applications/[id]",
  "src/features/shell/form-page/form-page.tsx": "/interviews/new",
  "src/features/shell/theme-script/theme-script.tsx": "/",
};

/** The folders directly inside `parent`. */
function folders(parent) {
  return readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(parent, entry.name));
}

/** One folder per component: in the design system, the shared components, and each feature. */
const ROOTS = [...folders("src/components/ui"), ...folders("src/components/shared"), ...folders("src/features").flatMap(folders)];

/** The component files under the roots: .tsx files that are neither a test nor a story. */
function components(roots) {
  return roots.flatMap((root) =>
    readdirSync(root)
      .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx") && !name.endsWith(".stories.tsx"))
      .map((name) => join(root, name)),
  );
}

/**
 * What's wrong, one line each: a component with no stories and no entry, and an entry whose
 * component, parent stories or page is gone.
 * @param {{ files: string[], exists: (path: string) => boolean, pages: string[],
 *   shownIn?: Record<string, string>, onPage?: Record<string, string> }} tree
 * @returns {string[]}
 */
export function storyProblems({ files, exists, pages, shownIn = SHOWN_IN, onPage = ON_PAGE }) {
  const listed = (file) => file in shownIn || file in onPage;
  return [
    ...files.map((file) => componentProblem(file, exists(file.replace(/\.tsx$/, ".stories.tsx")), listed(file))),
    ...entryProblems(shownIn, "SHOWN_IN", files, (parent) => !exists(parent) && `which doesn't exist`, "is shown in"),
    ...entryProblems(onPage, "ON_PAGE", files, (page) => !pages.includes(page) && "which scripts/pages.mjs doesn't list", "is on"),
  ].filter(Boolean);
}

/** A component with stories and an entry, or with neither. */
function componentProblem(file, hasStories, listed) {
  if (hasStories && listed) return `${file}: has stories now, so remove its entry in scripts/check-stories.mjs`;
  if (!hasStories && !listed) {
    const stories = file.replace(/^.*\//, "").replace(/\.tsx$/, ".stories.tsx");
    return `${file}: add ${stories} beside it, one story per state (CODING_STANDARDS.md, "Storybook shows the app as it is")`;
  }
  return null;
}

/** Entries whose component is gone, or whose target (parent stories, page) `missing` reports. */
function entryProblems(entries, list, files, missing, verb) {
  return Object.entries(entries).map(([file, target]) => {
    if (!files.includes(file)) return `${file}: gone, so remove its ${list} entry in scripts/check-stories.mjs`;
    const why = missing(target);
    return why ? `${file}: ${verb} ${target}, ${why}` : null;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = storyProblems({
    files: components(ROOTS),
    exists: existsSync,
    pages: PAGES.map((page) => page.path),
  });
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} component${problems.length === 1 ? "" : "s"} without stories.`);
    process.exit(1);
  }
  console.log("Stories: OK");
}
