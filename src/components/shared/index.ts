// Bigfoot's shared components' one entry point (CODING_STANDARDS.md, "Where code goes"): what more
// than one feature uses, named, never `export *`. Components inside import each other by alias path
// to the file, never through here.

export { ApplicationProgress } from "@/components/shared/application-progress/application-progress";
export { Avatar, initials } from "@/components/shared/avatar/avatar";
export { DateTile } from "@/components/shared/date-tile/date-tile";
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
  HeaderBigfoot,
  MagnifierBigfoot,
  NotebookBigfoot,
  PeekOverBigfoot,
  PeekRightBigfoot,
  PonderingCalendarBigfoot,
  QuestionSignBigfoot,
  SadBigfoot,
  WelcomeBigfoot,
  WritingBigfoot,
} from "@/components/shared/illustrations/illustrations";
export {
  ABANDONED_PILL,
  CATEGORY_TONE,
  GROUP_TONE,
  interviewMark,
  OUTCOME_TONE,
  UNSCHEDULED_PILL,
} from "@/components/shared/status-tone/status-tone";
