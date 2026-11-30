import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Table, TableBody } from "@/components/ui";
import { ApplicationNext, ApplicationNextLine } from "@/components/shared/application-next/application-next";
import { ApplicationProgress } from "@/components/shared/application-progress/application-progress";
import { ApplicationTableRow } from "@/components/shared/application-table-row/application-table-row";
import { on } from "@/test/pages";

// One application in a table, as the applications list and the journey's Where things stand draw
// it, at the stories' fixed today (Wednesday 18 November, 9:30). Each story has a phone twin, where
// the row stacks into its first cell.

const interviews = [
  { completed: true, at: on(-6, 10) },
  { completed: false, at: on(1, 14) },
];
const upcoming = [{ title: "Hiring Manager", category: "hiring_manager" as const, at: on(1, 14) }];
const href = "/applications/birch-labs";

/** Progress and Next as a link row of the applications list draws them. */
const linkedParts = {
  progress: <ApplicationProgress group="scheduled" label="Interview scheduled" interviews={interviews} status="in_progress" />,
  phoneProgress: <ApplicationProgress group="scheduled" label="Interview scheduled" interviews={interviews} status="in_progress" inline />,
  next: <ApplicationNext upcoming={upcoming} row="link" />,
  phoneNext: <ApplicationNextLine upcoming={upcoming} row="link" />,
};

const meta = {
  component: ApplicationTableRow,
  args: {
    company: "Birch Labs",
    title: "Senior Frontend Engineer",
    ...linkedParts,
    list: { id: "birch-labs", location: "Remote", href },
  },
  decorators: [
    (Story) => (
      <div className="max-w-4xl rounded-card bg-card py-2">
        <Table flush compact>
          <TableBody>{Story()}</TableBody>
        </Table>
      </div>
    ),
  ],
} satisfies Meta<typeof ApplicationTableRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { globals: { viewport: { value: "phone", isRotated: false } } };

/** The applications list's row: the company opens the application, and a chevron ends the row. */
export const Linked: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Birch Labs/ })).toHaveAttribute("href", href);
  },
};
export const LinkedPhone: Story = { ...Linked, ...phone };

/** The journey's row: plain text, no Location or chevron column, and today and tomorrow as a filled badge. */
export const Plain: Story = {
  args: {
    next: <ApplicationNext upcoming={upcoming} row="plain" />,
    phoneNext: <ApplicationNextLine upcoming={upcoming} row="plain" />,
    list: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Birch Labs")).toBeVisible();
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};
export const PlainPhone: Story = { ...Plain, ...phone };

/** An applications list row with no location: a dash in the Location column, and nothing after the role on a phone. */
export const NoLocation: Story = {
  args: { list: { id: "birch-labs", location: null, href } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Remote/)).not.toBeInTheDocument();
  },
};
export const NoLocationPhone: Story = { ...NoLocation, ...phone };

/** A sample application: the Sample badge after the role. */
export const Sample: Story = {
  args: { sample: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sample")).toBeVisible();
  },
};
export const SamplePhone: Story = { ...Sample, ...phone };

/** The application just added (BIG-283): a soft brand fill inside a brand-tinted ring. */
export const JustAdded: Story = {
  args: { list: { id: "birch-labs", location: "Remote", href, marked: true } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('tr[data-application-id="birch-labs"]')).toHaveClass("bg-brand-softer");
  },
};
export const JustAddedPhone: Story = { ...JustAdded, ...phone };

/** A long company and role wrap rather than pushing the row wider. */
export const LongText: Story = {
  args: {
    company: "Birch Labs International Holdings and Partners",
    title: "Senior Frontend Engineer, Design Systems and Accessibility Platform",
  },
};
export const LongTextPhone: Story = { ...LongText, ...phone };
