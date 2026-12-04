import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { application, interview } from "@/test/applications";
import { on } from "@/test/pages";
import { chooseOption } from "@/test/select";
import { InterviewHeading } from "@/features/applications/interview-heading/interview-heading";

// The interview page's heading. Dates are counted from today, so the badge reads as it
// would on the page. Server Actions are mocked (src/app/applications/__mocks__/actions.ts) and
// succeed unless a story says otherwise.
/** `days` from the stories' fixed today (NOW) at `hour`:00 local time; negative is past. */
const daysFromNow = (days: number, hour = 15) => on(days, hour);

const upcoming = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: daysFromNow(2, 11),
  completed: false,
  participants: [
    { id: "ines", role: "Engineering Manager", name: "Inés Ortega" },
    { id: "staff", role: "Staff Engineer", name: null },
  ],
});
const completed = interview("manager", {
  application_id: "lumen",
  category: "hiring_manager",
  title: "Hiring Manager",
  at: daysFromNow(-10, 11),
  participants: [{ id: "ines", role: "Engineering Manager", name: "Inés Ortega" }],
});
const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  interviews: [completed, upcoming],
});

const meta = {
  component: InterviewHeading,
  args: { app: lumen, interview: upcoming },
  decorators: [(Story) => <main className="max-w-4xl">{Story()}</main>],
} satisfies Meta<typeof InterviewHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Upcoming: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Lumen Bio" })).toHaveClass("underline");
    await expect(canvas.getByRole("heading", { level: 1, name: "Round 2 · Technical Deep-Dive" })).toBeVisible();
    await expect(canvas.getByText("With Inés Ortega (Engineering Manager), Staff Engineer")).toBeVisible();
    await expect(canvas.getByText("Project deep-dive")).toBeVisible();
    await expect(await canvas.findByText("Upcoming · in 2 days")).toBeVisible();
    // An action for the whole page is a labelled tertiary button.
    await expect(canvas.getByRole("button", { name: "Edit details" })).toHaveClass("btn-tertiary");
  },
};

export const Completed: Story = {
  args: { interview: completed },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Round 1 · Hiring Manager" })).toBeVisible();
    await expect(await canvas.findByText("Completed · 10 days ago")).toBeVisible();
  },
};

export const ClosedApplication: Story = {
  args: { app: { ...lumen, status: "closed", outcome: "no_offer", cause: "rejected" }, interview: completed },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Closed · Rejected")).toBeVisible();
    await expect(await canvas.findByText("Completed · 10 days ago")).toBeVisible();
  },
};

export const NobodyYet: Story = {
  args: { interview: { ...upcoming, participants: [] } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add who you’re meeting" }));
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Role" })).toHaveFocus());
  },
};

export const EditParticipants: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const [, second] = canvas.getAllByRole("textbox", { name: /^Name/ });
    await userEvent.type(second, "Ana Silva");
    await expect(canvas.getByText(/changes them on every interview they’re in/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(actions.updateInterviewAction).toHaveBeenCalledWith("lumen", upcoming.id, {
        participants: [
          { id: "ines", role: "Engineering Manager", name: "Inés Ortega" },
          { id: "staff", role: "Staff Engineer", name: "Ana Silva" },
        ],
      }),
    );
  },
};

export const OwnTitle: Story = {
  args: {
    interview: { ...upcoming, category: "decision_maker", title: "Strategic Alignment with the Sr Director of Platform" },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Round 2 · Strategic Alignment with the Sr Director of Platform" }),
    ).toBeVisible();
    await expect(canvas.getByText("Decision maker")).toBeVisible();
  },
};

export const Editing: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("combobox", { name: /^Category/ })).toHaveFocus();
    await expect(canvas.getByRole("textbox", { name: /^Title/ })).toHaveValue("Technical Deep-Dive");
  },
};

export const SaveCategoryAndTitle: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await chooseOption(userEvent, canvas.getByRole("combobox", { name: /^Category/ }), "System design");
    const title = canvas.getByRole("textbox", { name: /^Title/ });
    await expect(title).toHaveValue("Technical Deep-Dive");
    await userEvent.clear(title);
    await userEvent.type(title, "Retrospective System Design");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(actions.updateInterviewAction).toHaveBeenCalledWith("lumen", upcoming.id, {
        category: "system_design",
        title: "Retrospective System Design",
      }),
    );
  },
};

/** An Unscheduled interview: no date yet, so the interview the company confirmed but hasn't booked. */
const unscheduled = interview("leadership", {
  application_id: "lumen",
  category: "people_management",
  title: "Leadership",
  at: null,
  completed: false,
  participants: [{ id: "priya", role: "VP Engineering", name: "Priya Nair" }],
});

export const Unscheduled: Story = {
  args: { app: { ...lumen, interviews: [completed, upcoming, unscheduled] }, interview: unscheduled },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Round 3 · Leadership" })).toBeVisible();
    await expect(canvas.getByText("Date TBD")).toBeVisible();
    await expect(canvas.getByText("Upcoming · date TBD")).toBeVisible();
  },
};

export const AddTheDate: Story = {
  args: { ...Unscheduled.args, editOnOpen: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    const date = canvas.getByRole("button", { name: "Date, Pick a date" });
    await expect(date).toBeEnabled();
    await expect(canvas.getByLabelText("Time")).toHaveValue("");
    await userEvent.click(date);
    await userEvent.click(within(await screen.findByRole("grid")).getByText("15"));
    await userEvent.type(canvas.getByLabelText("Time"), "10:00");
    await expect(canvas.getByRole("form", { name: "Edit details" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(actions.updateInterviewAction).toHaveBeenCalledWith("lumen", unscheduled.id, { at: expect.stringMatching(/T/) }),
    );
    await expect(actions.updateInterviewAction).toHaveBeenCalledTimes(1);
  },
};

export const AddTheDateWithNoDate: Story = {
  args: AddTheDate.args,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the date and time, or turn on Date TBD.");
    await expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  },
};

export const DateTbdTurnedOff: Story = {
  args: Unscheduled.args,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).toBeChecked();
    await expect(canvas.getByRole("button", { name: /^Date, / })).toBeDisabled();
    // The label is the switch's big tap target: it flips the switch, and Edit details stays open.
    await userEvent.click(canvas.getByText("Date TBD", { selector: "label" }));
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).not.toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the date and time, or turn on Date TBD.");
    await expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  },
};

export const Postpone: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("switch", { name: "Date TBD" }));
    await expect(canvas.getByRole("button", { name: /^Date, / })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(actions.updateInterviewAction).toHaveBeenCalledWith("lumen", upcoming.id, { at: null, noDate: true }));
    await expect(await canvas.findByText("Upcoming · date TBD")).toBeVisible();
  },
};

/** Lumen Bio once Withdrawn: the Leadership round was never booked, the Technical one was booked and called off. */
const cancelledTbd = { ...unscheduled, cancelled: true };
const cancelledDated = { ...upcoming, cancelled: true };
const withdrawn = {
  ...lumen,
  status: "closed" as const,
  outcome: "no_offer" as const,
  cause: "withdrawn" as const,
  interviews: [completed, cancelledDated, cancelledTbd],
};

export const Cancelled: Story = {
  args: { app: withdrawn, interview: cancelledDated },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Cancelled", { selector: "span" })).toBeVisible();
    await expect(canvas.queryByText("Upcoming", { exact: false })).not.toBeInTheDocument();
    await expect(canvas.getByText("Closed · Withdrawn")).toBeVisible();
  },
};

export const CancelledWithoutADate: Story = {
  args: { app: withdrawn, interview: cancelledTbd },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Date TBD")).toBeVisible();
    await expect(canvas.getByText("Cancelled", { selector: "span" })).toBeVisible();
  },
};

export const CancelledEditing: Story = {
  args: { ...CancelledWithoutADate.args, editOnOpen: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch", { name: "Cancelled" })).toBeChecked();
    await expect(canvas.getByRole("switch", { name: "Date TBD" })).toBeChecked();
  },
};

export const CancelOnAnActiveApplication: Story = {
  args: { editOnOpen: true },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "Cancelled" });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(actions.updateInterviewAction).toHaveBeenCalledWith("lumen", upcoming.id, { cancelled: true }));
  },
};

export const CancelledEditingOnAPhone: Story = {
  ...CancelledEditing,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const EmptyTitle: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const title = canvas.getByRole("textbox", { name: /^Title/ });
    await userEvent.clear(title);
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the title.");
    await expect(title).toHaveAccessibleDescription("Enter the title.");
    await expect(title).toHaveFocus();
    await expect(actions.updateInterviewAction).not.toHaveBeenCalled();
  },
};

export const Delete: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^More actions/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete interview" }));
    await expect(await screen.findByRole("alertdialog", { name: "Delete interview?" })).toBeVisible();
    await expect(actions.deleteInterviewAndLeaveAction).not.toHaveBeenCalled();
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^More actions/ }));
    await expect(await screen.findByRole("menuitem", { name: "Edit details" })).toBeVisible();
    await expect(screen.getByRole("menuitem", { name: "Delete interview" })).toBeVisible();
  },
};
