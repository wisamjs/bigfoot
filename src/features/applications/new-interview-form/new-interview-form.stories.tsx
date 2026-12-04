import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import { createInterviewAction } from "@/app/applications/actions";
import { previewApplications } from "@/lib/mock-data";
import { NOW } from "@/test/pages";
import { chooseOption } from "@/test/select";
import { NewInterviewForm } from "@/features/applications/new-interview-form/new-interview-form";

// The Add interview page's form: from the + menu, choosing among the landing page's sample
// applications, or from an application's page, for it. The props are a union, so each story renders
// its own form. Server Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed.
const applications = previewApplications(NOW);
const datadog = applications.find((app) => app.id === "datadog")!;

/** The story's form, for these props. */
function form(props: ComponentProps<typeof NewInterviewForm>) {
  return function Form() {
    return <NewInterviewForm {...props} />;
  };
}

const meta = {
  component: NewInterviewForm,
  decorators: [(Story) => <div className="max-w-2xl">{Story()}</div>],
} satisfies Meta<typeof NewInterviewForm>;

export default meta;
type Story = StoryObj<Meta>;

export const Default: Story = { render: form({ applications }) };

export const FromApplication: Story = {
  render: form({ application: datadog }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("combobox", { name: /^Application/ })).not.toBeInTheDocument();
    await expect(canvas.getByRole("combobox", { name: /^Category/ })).toBeVisible();
  },
};

export const NoApplications: Story = { render: form({ applications: [] }) };

export const MissingFields: Story = {
  render: form({ applications }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await expect(canvas.getByRole("combobox", { name: /^Application/ })).toHaveFocus();
    await expect(canvas.getByRole("button", { name: /^Date, / })).toHaveAttribute("aria-invalid", "true");
    await expect(canvas.getByRole("group", { name: "Who you’re meeting" })).toHaveAccessibleDescription(
      "Add at least one person you’re meeting.",
    );
    await expect(createInterviewAction).not.toHaveBeenCalled();
  },
};

export const NoDateChosen: Story = {
  render: form({ application: datadog }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "Recruiter");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await expect(canvas.getByRole("button", { name: /^Date, / })).toHaveAccessibleDescription(
      "Enter the date and time, or choose Date TBD.",
    );
    await expect(createInterviewAction).not.toHaveBeenCalled();
  },
};

export const DateTbd: Story = {
  render: form({ application: datadog }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Date TBD" }));
    await expect(canvas.getByRole("button", { name: /^Date, / })).toBeDisabled();
    await expect(canvas.getByLabelText("Time")).toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "VP Engineering");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await waitFor(() => expect(createInterviewAction).toHaveBeenCalledWith("datadog", expect.objectContaining({ at: null, noDate: true })));
  },
};

export const Add: Story = {
  render: form({ application: datadog }),
  play: async ({ canvas, userEvent }) => {
    await chooseOption(userEvent, canvas.getByRole("combobox", { name: /^Category/ }), "System design");
    const title = canvas.getByRole("textbox", { name: /^Title/ });
    await expect(title).toHaveValue("System design");
    await userEvent.clear(title);
    await userEvent.type(title, "Retrospective System Design");
    await userEvent.click(canvas.getByRole("button", { name: /^Date, / }));
    await userEvent.click(within(await screen.findByRole("grid")).getByText("15"));
    await userEvent.type(canvas.getByLabelText("Time"), "14:30");
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "Staff Engineer");
    await chooseOption(userEvent, canvas.getByRole("combobox", { name: "Add someone you’ve met" }), /Priya Shah/);
    // Picking someone moves focus to their row a frame later: wait for it, or typing below can start
    // in How it went and finish in their name.
    await waitFor(() => expect(canvas.getByDisplayValue("Priya Shah")).toHaveFocus());
    await userEvent.type(canvas.getByRole("textbox", { name: "How it went" }), "Bring the system design notes");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await waitFor(() =>
      expect(createInterviewAction).toHaveBeenCalledWith(
        "datadog",
        expect.objectContaining({
          category: "system_design",
          title: "Retrospective System Design",
          how_it_went: "Bring the system design notes",
          participants: [
            { role: "Staff Engineer", name: null },
            { id: "datadog-Senior Engineer-Priya Shah", role: "Senior Engineer", name: "Priya Shah" },
          ],
        }),
      ),
    );
  },
};

export const AddFails: Story = {
  render: form({ application: datadog }),
  beforeEach: () => {
    mocked(createInterviewAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Date, / }));
    await userEvent.click(within(await screen.findByRole("grid")).getByText("15"));
    await userEvent.type(canvas.getByLabelText("Time"), "09:00");
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "Recruiter");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await expect(await canvas.findByText(/Couldn’t reach Bigfoot’s server/)).toBeVisible();
  },
};

export const LongText: Story = {
  render: form({
    applications: [
      {
        ...datadog,
        id: "long",
        company: "Northern Lights Software Engineering Co-operative of British Columbia",
        title: "Senior Staff Software Engineer, Developer Experience and Internal Platform Tooling",
      },
    ],
  }),
  play: async ({ canvas, userEvent }) => {
    await chooseOption(userEvent, canvas.getByRole("combobox", { name: /^Application/ }), /Northern Lights/);
  },
};

/** Withdrawn from Datadog: a Closed application, whose interviews took place unless Cancelled. */
const withdrawn = { ...datadog, status: "closed", outcome: "no_offer", cause: "withdrawn", closed_on: "2026-11-01" } as const;

export const Cancelled: Story = {
  render: form({ application: datadog }),
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole("checkbox", { name: "Cancelled" });
    await expect(box).toHaveAccessibleDescription("Booked, then called off. It keeps its date and counts as a round you reached.");
    await userEvent.click(box);
    await userEvent.click(canvas.getByRole("checkbox", { name: "Date TBD" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "Recruiter");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await waitFor(() =>
      expect(createInterviewAction).toHaveBeenCalledWith("datadog", expect.objectContaining({ at: null, cancelled: true })),
    );
  },
};

export const CancelledOnAClosedApplication: Story = {
  render: form({ application: withdrawn }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("checkbox", { name: "Date TBD" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Cancelled" }));
    await userEvent.click(canvas.getByRole("checkbox", { name: "Date TBD" }));
    await userEvent.type(canvas.getByRole("textbox", { name: "Role" }), "Engineering Manager");
    await userEvent.click(canvas.getByRole("button", { name: "Add interview" }));
    await waitFor(() =>
      expect(createInterviewAction).toHaveBeenCalledWith("datadog", expect.objectContaining({ at: null, noDate: true, cancelled: true })),
    );
  },
};

export const CancelledOnAPhone: Story = {
  render: form({ application: withdrawn }),
  decorators: [(Story) => <div className="px-6">{Story()}</div>],
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Cancelled" }));
    await expect(canvas.getByRole("checkbox", { name: "Date TBD" })).toBeVisible();
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
