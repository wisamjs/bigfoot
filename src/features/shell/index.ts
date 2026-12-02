// The shell feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { AppFooter } from "@/features/shell/app-footer/app-footer";
export { AppShell, type ShellProps } from "@/features/shell/app-shell/app-shell";
export { ApplicationsBackLink, ApplicationsBreadcrumb, PostingsBackLink, rememberView } from "@/features/shell/back-links/back-links";
export { FormPage, TitleBlock } from "@/features/shell/form-page/form-page";
export { HeaderBar } from "@/features/shell/header-bar/header-bar";
export { HeaderMenu } from "@/features/shell/header-menu/header-menu";
export { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
export { SummaryLine } from "@/features/shell/summary-line/summary-line";
export { ThemeScript } from "@/features/shell/theme-script/theme-script";
export { ThemeToggle } from "@/features/shell/theme-toggle/theme-toggle";
export { setViewParams, viewSearch } from "@/features/shell/view-params/view-params";
export { HeaderMark, Wordmark } from "@/features/shell/wordmark/wordmark";
