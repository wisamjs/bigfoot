import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { applications, DESKTOP, MOBILE, NARROW, PAGE, unscheduledApplications, user } from "@/test/pages";
import { getCompleted, getUnscheduled, getUpcoming, interviewsSummary } from "@/lib/applications";
import { InterviewsPage, InterviewsPageSkeleton } from "@/features/interviews/interviews-page/interviews-page";

// The interviews page, whole, as /interviews renders it (BIG-308): Coming up and Completed, at a
// laptop's width and a phone's. "Today" is fixed (src/test/pages.ts), so the calendar opens on
// November 2026 on every run. The list shown comes from the URL (`?show=completed`), as a story's
// `query` sets it.

const meta = {
  title: "Pages/Interviews",
  component: InterviewsPage,
  args: { user, applications },
  ...PAGE,
  parameters: { ...PAGE.parameters, nextjs: { appDirectory: true, navigation: { pathname: "/interviews" } } },
} satisfies Meta<typeof InterviewsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page opened at `query`, such as `{ show: "completed" }`. */
function at(query: Record<string, string>) {
  return { parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/interviews", query } } } };
}

/** The rows in the list card: each opens its interview page. */
function rows(canvasElement: HTMLElement, label: string) {
  const list = within(canvasElement).getByRole("region", { name: label });
  return within(list).queryAllByRole("link");
}

/**
 * The page's frame: its heading, the summary line, the Show switch with `shown` picked, the calendar,
 * and no sideways scrolling. On wide screens Add interview is the page's one brand button, on the
 * heading's right; on a phone the header's floating + adds instead (BIG-271).
 */
async function expectFrame(canvasElement: HTMLElement, shown: "Coming up" | "Completed") {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("heading", { level: 1, name: "Interviews" })).toBeVisible();
  const show = canvas.getByRole("radiogroup", { name: "Show" });
  await expect(within(show).getByRole("radio", { name: new RegExp(`^${shown} \\d+$`) })).toBeChecked();
  await expect(canvas.getByRole("region", { name: "Calendar" })).toBeVisible();
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  const add = within(canvasElement.querySelector("main")!).queryByRole("link", { name: "Add interview" });
  if (doc.clientWidth < 640) await expect(add).not.toBeInTheDocument();
  else await expect(add).toHaveClass("btn-brand");
}

/** From `lg` up the list sits left of the calendar; narrower, the calendar comes first, above it. */
async function expectCalendarPlaced(canvasElement: HTMLElement, label: string) {
  const canvas = within(canvasElement);
  const calendar = canvas.getByRole("region", { name: "Calendar" }).getBoundingClientRect();
  const list = canvas.getByRole("region", { name: label }).getBoundingClientRect();
  if (canvasElement.ownerDocument.documentElement.clientWidth >= 1024) await expect(list.right).toBeLessThan(calendar.left);
  else await expect(calendar.bottom).toBeLessThan(list.top);
}

/** Coming up: the summary line, and every upcoming interview, soonest first, then any Date TBD. */
const comingUp: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Coming up");
    await expect(canvas.getByText(interviewsSummary(applications)[0].text)).toBeVisible();
    await expect(await within(canvasElement).findByRole("heading", { level: 2, name: "Coming up" })).toBeVisible();
    await expect(rows(canvasElement, "Interviews coming up")).toHaveLength(
      getUpcoming(applications).length + getUnscheduled(applications).length,
    );
    await expectCalendarPlaced(canvasElement, "Interviews coming up");
  },
};
export const ComingUpDesktop: Story = {
  ...comingUp,
  ...DESKTOP,
  play: async (context) => {
    await comingUp.play!(context);
    // The header's pill marks the page; on a phone the header's menu does (BIG-262).
    await expect(context.canvas.getByRole("link", { name: "Interviews" })).toHaveAttribute("aria-current", "page");
  },
};
export const ComingUpMobile: Story = { ...comingUp, ...MOBILE };
export const ComingUpNarrow: Story = { ...comingUp, ...NARROW };

/** With Unscheduled interviews (BIG-221): a "Date TBD" group after Coming up, each row with its TBD tile. */
const withDateTbd: Story = {
  args: { applications: unscheduledApplications },
  play: async ({ canvasElement }) => {
    await expectFrame(canvasElement, "Coming up");
    const tbd = await within(canvasElement).findByRole("region", { name: "Date TBD" });
    await expect(within(tbd).getAllByRole("link")).toHaveLength(getUnscheduled(unscheduledApplications).length);
    await expect(within(canvasElement).getByText(/\d+ Date TBD/)).toBeVisible();
  },
};
export const WithDateTbdDesktop: Story = { ...withDateTbd, ...DESKTOP };
export const WithDateTbdMobile: Story = { ...withDateTbd, ...MOBILE };

/** Completed (`?show=completed`): every Completed interview, newest first, muted. */
const completed: Story = {
  ...at({ show: "completed" }),
  play: async ({ canvasElement }) => {
    await expectFrame(canvasElement, "Completed");
    await expect(await within(canvasElement).findByRole("heading", { level: 2, name: "Completed" })).toBeVisible();
    const links = rows(canvasElement, "Completed interviews");
    const expected = getCompleted(applications);
    await expect(links).toHaveLength(expected.length);
    await expect(links[0]).toHaveAccessibleName(
      new RegExp(`^Open interview: ${expected[0].application.company}, ${expected[0].interview.title},`),
    );
    await expectCalendarPlaced(canvasElement, "Completed interviews");
  },
};
export const CompletedDesktop: Story = { ...completed, ...DESKTOP };
export const CompletedMobile: Story = { ...completed, ...MOBILE };

/** No interviews yet: no summary line, Bigfoot's all quiet, and Completed's line saying where they'll show. */
const empty: Story = {
  args: { applications: [] },
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Coming up");
    await expect(await canvas.findByRole("heading", { level: 2, name: "All quiet in the woods" })).toBeVisible();
  },
};
export const EmptyDesktop: Story = { ...empty, ...DESKTOP };
export const EmptyMobile: Story = { ...empty, ...MOBILE };

/** No Completed interviews yet. */
export const EmptyCompletedDesktop: Story = {
  ...DESKTOP,
  ...at({ show: "completed" }),
  args: { applications: [] },
  play: async ({ canvas, canvasElement }) => {
    await expectFrame(canvasElement, "Completed");
    await expect(canvas.getByText("Interviews show up here once they’re over.")).toBeVisible();
  },
};

/** While the page loads: the heading and the switch's label are real, the rest skeleton shapes. */
export const LoadingDesktop: Story = { ...DESKTOP, render: () => <InterviewsPageSkeleton /> };
export const LoadingMobile: Story = { ...MOBILE, render: () => <InterviewsPageSkeleton /> };
