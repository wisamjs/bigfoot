// Bigfoot's shared components' one entry point (CODING_STANDARDS.md, "Where code goes"): what more
// than one feature uses, named, never `export *`. Components inside import each other by alias path
// to the file, never through here.

export {
  ApplicationNext,
  ApplicationNextLine,
  type NextInterview,
  type NextRow,
} from "@/components/shared/application-next/application-next";
export { BasePathProvider, Link, useAppHref, useAppRouter } from "@/components/shared/app-link/app-link";
export { ApplicationProgress } from "@/components/shared/application-progress/application-progress";
export {
  ApplicationTableRow,
  locationCellClasses,
  MARKED_ROW_CLASSES,
  nextCellClasses,
  progressCellClasses,
} from "@/components/shared/application-table-row/application-table-row";
export { Avatar, initials } from "@/components/shared/avatar/avatar";
export { CategoryBadge } from "@/components/shared/category-badge/category-badge";
export { ChartCard } from "@/components/shared/chart-card/chart-card";
export { ColumnBars, ColumnLegend, type Column, type Segment, type SegmentFill } from "@/components/shared/column-bars/column-bars";
export { EmptyAddApplicationLink } from "@/components/shared/empty-add-application-link/empty-add-application-link";
export { interviewDayMarks, type AheadDot } from "@/components/shared/day-marks/day-marks";
export { DateTile, DateTileSkeleton, type DateTileTone } from "@/components/shared/date-tile/date-tile";
export { EmptyState } from "@/components/shared/empty-state/empty-state";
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
export { InterviewDay, InterviewDays, InterviewDaysSkeleton } from "@/components/shared/interview-day/interview-day";
export { InterviewGroup, InterviewGroupSkeleton, type InterviewGroupLevel } from "@/components/shared/interview-group/interview-group";
export { InterviewItem } from "@/components/shared/interview-item/interview-item";
export { SampleBadge } from "@/components/shared/sample-badge/sample-badge";
export { TakeawayBox } from "@/components/shared/takeaway-box/takeaway-box";
export {
  CANCELLED_PILL,
  CATEGORY_TONE,
  closedTone,
  GROUP_TONE,
  interviewMark,
  UNSCHEDULED_PILL,
} from "@/components/shared/status-tone/status-tone";
