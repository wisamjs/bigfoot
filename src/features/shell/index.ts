// The shell feature's one entry point (CODING_STANDARDS.md, "Where code goes"): what routes and
// other features use, named, never `export *`. Files inside import each other by alias path to the
// file, never through here.

export { AppFooter } from "@/features/shell/app-footer/app-footer";
export { AppHeader } from "@/features/shell/app-header/app-header";
export { Avatar, initials } from "@/features/shell/avatar/avatar";
export { ApplicationsBackLink, ApplicationsBreadcrumb, rememberView } from "@/features/shell/back-links/back-links";
export { FormPage, TitleBlock } from "@/features/shell/form-page/form-page";
export {
  CalendarBigfoot,
  CalendarSurprisedBigfoot,
  CelebratingBigfoot,
  ClipboardBigfoot,
  ClipboardWritingBigfoot,
  ClockBigfoot,
  DoubleThumbsUpBigfoot,
  FamilyBigfoot,
  FolderHugBigfoot,
  MagnifierBigfoot,
  NotebookBigfoot,
  PeekOverBigfoot,
  PeekRightBigfoot,
  PonderingCalendarBigfoot,
  QuestionSignBigfoot,
  SadBigfoot,
  WelcomeBigfoot,
  WritingBigfoot,
} from "@/features/shell/illustrations/illustrations";
export { PrefetchRoutes } from "@/features/shell/prefetch-routes/prefetch-routes";
export { SummaryLine } from "@/features/shell/summary-line/summary-line";
export { ThemeScript } from "@/features/shell/theme-script/theme-script";
export { ThemeToggle } from "@/features/shell/theme-toggle/theme-toggle";
export { setViewParams, viewSearch } from "@/features/shell/view-params/view-params";
export { Wordmark } from "@/features/shell/wordmark/wordmark";
