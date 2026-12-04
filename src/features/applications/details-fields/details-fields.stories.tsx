import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Button } from "@/components/ui";
import { isPosting, type Application, type Posting } from "@/lib/applications";
import { application, posting } from "@/test/applications";
import { dayOf } from "@/test/pages";
import {
  DetailsFields,
  FormAlert,
  IdentityFields,
  useDetails,
  type DetailField,
  type DetailValues,
} from "@/features/applications/details-fields/details-fields";

// The details fields Add application and the application page's Details card share, with the
// form-level alert. A story's form checks the company and title on Check, as Add application does.

const quillon = application("quillon", {
  company: "Quillon",
  title: "Engineering Manager, Payments",
  applied_on: dayOf(-12),
  location: "remote",
  posting_url: "https://quillon.example/jobs/7",
});

const NONE: DetailValues = {
  company: "",
  title: "",
  applied_on: "",
  source: "",
  closed_on: "",
  outcome_note: "",
  location: "",
  office_days: "",
  salary: "",
  posting_url: "",
};

/** An application's dates, source, and outcome note; none for a posting. */
function ending(app: Application | Posting): Partial<DetailValues> {
  if (isPosting(app)) return {};
  return { applied_on: app.applied_on, source: app.source, closed_on: app.closed_on ?? "", outcome_note: app.outcome_note ?? "" };
}

/** What the fields hold for `app`, or nothing for a new one. */
function valuesOf(app?: Application | Posting): DetailValues {
  if (!app) return NONE;
  return {
    ...NONE,
    company: app.company,
    title: app.title,
    ...ending(app),
    location: app.location ?? "",
    office_days: app.office_days ? String(app.office_days) : "",
    salary: app.salary ?? "",
    posting_url: app.posting_url ?? "",
  };
}

/** The fields in a form, with its alert under them; Check runs the company and title checks. */
function Details({
  app,
  only = false,
  salary = false,
  onCommit,
}: {
  app?: Application | Posting;
  /** Only Company and Title, as Add application asks for them. */
  only?: boolean;
  salary?: boolean;
  onCommit?: (name: DetailField, value: string) => void;
}) {
  const details = useDetails(valuesOf(app));
  return (
    <form
      aria-label="Details"
      noValidate
      className="flex max-w-lg flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        details.check({ company: details.values.company, title: details.values.title }, { creating: true });
      }}
    >
      {only ? <IdentityFields details={details} /> : <DetailsFields details={details} app={app} salary={salary} onCommit={onCommit} />}
      <FormAlert message={details.invalid} />
      <Button type="submit" className="self-start">
        Check
      </Button>
    </form>
  );
}

const meta = {
  component: Details,
  args: { app: quillon },
} satisfies Meta<typeof Details>;

export default meta;
type Story = StoryObj<typeof meta>;

export const IdentityOnly: Story = {
  args: { app: undefined, only: true },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("textbox")).toHaveLength(2);
    await expect(canvas.getByRole("textbox", { name: /^Company/ })).toBeRequired();
    await expect(canvas.getByRole("textbox", { name: /^Title/ })).toBeRequired();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
};

export const FormError: Story = {
  args: { app: undefined, only: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Check" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Enter the company. 1 more field needs fixing.");
    const company = canvas.getByRole("textbox", { name: /^Company/ });
    await expect(company).toHaveFocus();
    await expect(company).toHaveAccessibleDescription("Enter the company.");
    await expect(canvas.getByRole("textbox", { name: /^Title/ })).toHaveAttribute("aria-invalid", "true");
  },
};

export const FormErrorPhone: Story = {
  ...FormError,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const FixingClearsTheError: Story = {
  args: { app: undefined, only: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Check" }));
    const company = canvas.getByRole("textbox", { name: /^Company/ });
    await userEvent.type(company, "Quillon");
    await expect(company).not.toHaveAttribute("aria-invalid");
  },
};

export const AnApplication: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: /^Company/ })).toHaveValue("Quillon");
    await expect(canvas.getByRole("button", { name: /^Applied/ })).toBeVisible();
    await expect(canvas.getByRole("radio", { name: "Remote" })).toBeChecked();
    await expect(canvas.queryByRole("group", { name: "Days in office" })).not.toBeInTheDocument();
    await expect(canvas.queryByText("Closed date")).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Open the Quillon posting in a new tab" })).toBeVisible();
  },
};

export const Hybrid: Story = {
  args: { app: { ...quillon, location: "hybrid", office_days: 3 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Hybrid" })).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "3 days a week" })).toBeChecked();
  },
};

export const PickLocation: Story = {
  args: { onCommit: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Hybrid" }));
    await expect(args.onCommit).toHaveBeenCalledWith("location", "hybrid");
    await userEvent.click(await canvas.findByRole("radio", { name: "2 days a week" }));
    await expect(args.onCommit).toHaveBeenCalledWith("office_days", "2");
  },
};

export const Salary: Story = {
  args: { app: { ...quillon, salary: "$190k" }, salary: true },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText(/^Salary/);
    await expect(field).toHaveAttribute("type", "password");
    await expect(field).toHaveAccessibleDescription("Stays hidden while you edit, so it’s safe on a shared screen.");
    await userEvent.click(canvas.getByRole("button", { name: "Show salary" }));
    await expect(field).toHaveAttribute("type", "text");
    await expect(canvas.getByRole("button", { name: "Hide salary" })).toBeVisible();
  },
};

export const Closed: Story = {
  args: {
    app: {
      ...quillon,
      status: "closed",
      outcome: "no_offer",
      cause: "rejected",
      closed_on: dayOf(-2),
      outcome_note: "Went with an internal candidate.",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Closed date/ })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: /^Outcome note/ })).toHaveValue("Went with an internal candidate.");
  },
};

export const APosting: Story = {
  args: { app: posting("alder", { company: "Alder & Finch", title: "Platform Engineer", posting_url: "https://alder.example/jobs/1" }) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Applied")).not.toBeInTheDocument();
    await expect(canvas.getByRole("textbox", { name: /^Company/ })).toHaveValue("Alder & Finch");
  },
};

export const LinkLeft: Story = {
  args: { app: { ...quillon, posting_url: null }, onCommit: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /^Posting link/ }), "https://quillon.example/jobs/7");
    await userEvent.tab();
    await waitFor(() => expect(args.onCommit).toHaveBeenCalledWith("posting_url", "https://quillon.example/jobs/7"));
  },
};

export const LongTextPhone: Story = {
  args: {
    app: {
      ...quillon,
      company: "Northern Lights Software Engineering Co-operative of British Columbia",
      title: "Senior Engineering Manager, Machine Learning Platform and Developer Experience",
      posting_url: "https://careers.northernlightssoftwareengineering.example/jobs/senior-engineering-manager-ml-platform",
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
