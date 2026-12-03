import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, within } from "storybook/test";
import { Table, TableBody } from "@/components/ui";
import { PROGRESS_LABELS, type ApplicationGroup } from "@/lib/applications";
import { brightwater, cobalt, fernway, harbour, kestrel, lumen, quillon, samples } from "@/test/pages";
import { ApplicationRow } from "@/features/applications/application-row/application-row";

// One row of the applications list, at the stories' fixed today (Wednesday 18 November). Each
// story has a phone twin, where the row stacks into its first cell.

const group = (id: ApplicationGroup["id"]) => ({ id, label: PROGRESS_LABELS[id] });

const meta = {
  component: ApplicationRow,
  args: { job: lumen, group: group("scheduled"), row: "link" },
  decorators: [
    (Story) => (
      <div className="max-w-4xl rounded-card bg-card py-2">
        <Table flush compact>
          <TableBody>{Story()}</TableBody>
        </Table>
      </div>
    ),
  ],
} satisfies Meta<typeof ApplicationRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = { globals: { viewport: { value: "phone", isRotated: false } } };

export const InterviewScheduled: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Lumen Bio/ })).toHaveAttribute("href", "/applications/lumen");
    await expect(canvas.getAllByText("Interview scheduled")[0]).toBeInTheDocument();
  },
};
export const InterviewScheduledPhone: Story = { ...InterviewScheduled, ...phone };

export const Waiting: Story = {
  args: { job: fernway, group: group("waiting") },
  play: async ({ canvas }) => {
    // Waiting since its interview 13 days ago.
    await expect((await canvas.findAllByText("Waiting · 13 days"))[0]).toBeInTheDocument();
  },
};
export const WaitingPhone: Story = { ...Waiting, ...phone };

export const Applied: Story = {
  args: { job: quillon, group: group("applied") },
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Applied · 5 days"))[0]).toBeInTheDocument();
  },
};
export const AppliedPhone: Story = { ...Applied, ...phone };

export const Ghosted: Story = {
  args: { job: kestrel, group: group("ghosted") },
  play: async ({ canvas, userEvent }) => {
    await expect((await canvas.findAllByText("Ghosted · 34 days"))[0]).toBeInTheDocument();
    const close = canvas.getAllByRole("button", { name: "Close as No response, Kestrel Freight" }).find((b) => b.checkVisibility())!;
    await userEvent.click(close);
    // The Close dialog, on No offer with the cause No response: the job seeker still confirms.
    const dialog = await screen.findByRole("dialog");
    await expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
  },
};
export const GhostedPhone: Story = {
  ...phone,
  args: Ghosted.args,
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText("Ghosted · 34 days"))[0]).toBeVisible();
    // Full width under the row's text.
    const close = canvas.getAllByRole("button", { name: "Close as No response, Kestrel Freight" }).find((b) => b.checkVisibility())!;
    const cell = close.closest("td")!.getBoundingClientRect();
    await expect(close.getBoundingClientRect().width).toBeGreaterThan(cell.width - 40);
  },
};

export const Unscheduled: Story = {
  args: { job: harbour, group: group("unscheduled") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Next round · date TBD")[0]).toBeInTheDocument();
  },
};
export const UnscheduledPhone: Story = { ...Unscheduled, ...phone };

export const Offer: Story = {
  args: { job: cobalt, group: group("offer") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Offer")[0]).toBeInTheDocument();
  },
};
export const OfferPhone: Story = { ...Offer, ...phone };

export const Rejected: Story = {
  args: { job: brightwater, group: group("closed") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Rejected")[0]).toBeInTheDocument();
  },
};
export const RejectedPhone: Story = { ...Rejected, ...phone };

export const Sample: Story = {
  args: { job: samples[0], group: group("scheduled") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Sample")[0]).toBeInTheDocument();
  },
};

export const Marked: Story = {
  args: { marked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Lumen Bio/ })).toBeInTheDocument();
  },
};

export const Plain: Story = {
  args: { row: "plain" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Picture: Story = {
  args: { row: "picture" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
};

export const LongText: Story = {
  args: {
    job: {
      ...lumen,
      company: "Lumen Biology and Computational Therapeutics International",
      title: "Senior Engineering Manager, Machine Learning Platform and Developer Experience",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /^Open Lumen Biology/ })).toBeInTheDocument();
  },
};
export const LongTextPhone: Story = { ...LongText, ...phone };
