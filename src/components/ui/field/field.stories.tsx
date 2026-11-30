import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Field, GroupLabel, RequiredNote } from "@/components/ui/field/field";
import { hintedProps, invalidProps } from "@/components/ui/field/field-error";
import { Input } from "@/components/ui/input/input";
import { SaveStatus } from "@/components/ui/save-status/save-status";

// Field, FieldError, RequiredMark/RequiredNote and Input, which together make a form field.
const meta = {
  component: Field,
  decorators: [(Story) => <div className="max-w-sm">{Story()}</div>],
  args: { id: "company", label: "Company", children: null },
  render: (args) => (
    <Field {...args}>
      <Input id={args.id} defaultValue="Stripe" required={args.required} {...invalidProps(`${args.id}-error`, args.error)} />
    </Field>
  ),
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A red * after the label; the form explains it once with RequiredNote. */
export const Required: Story = {
  args: { required: true },
  render: (args) => (
    <div className="flex flex-col gap-3">
      <RequiredNote />
      <Field {...args}>
        <Input id={args.id} required />
      </Field>
    </div>
  ),
};

/** Brand-subtle border under the pointer. */
export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

/** Brand border and ring. */
export const Focused: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText("Company"));
    await expect(canvas.getByLabelText("Company")).toHaveFocus();
  },
};

export const Disabled: Story = {
  render: (args) => (
    <Field {...args}>
      <Input id={args.id} defaultValue="Stripe" disabled />
    </Field>
  ),
};

/** Danger border, and the error under the field, read with its label. */
export const Error: Story = {
  args: { required: true, error: "Enter the company’s name." },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText(/Company/)).toHaveAccessibleDescription("Enter the company’s name.");
  },
};

/** A hint under the field says what to put in it, and is read with its label. */
export const WithHint: Story = {
  args: { id: "link", label: "Job posting link", hint: "From Ashby or Greenhouse. Bigfoot fills in the company, title, and location." },
  render: (args) => (
    <Field {...args}>
      <Input id={args.id} type="url" {...hintedProps(args.id, args.error)} />
    </Field>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Job posting link")).toHaveAccessibleDescription(/^From Ashby or Greenhouse/);
  },
};

/** An error takes the hint's place, with an alert icon, and is read with the label instead. */
export const WithHintError: Story = {
  ...WithHint,
  args: {
    ...WithHint.args,
    error: "Bigfoot can only read Ashby and Greenhouse job postings. Check the link, or enter the company and title below.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Job posting link")).toHaveAccessibleDescription(/^Bigfoot can only read/);
    await expect(canvas.queryByText(/^From Ashby or Greenhouse/)).not.toBeInTheDocument();
  },
};

/** A field that saves itself shows its SaveStatus at the end of the label's line. */
export const WithStatus: Story = {
  args: { status: <SaveStatus status={{ phase: "saved", run: 1 }} label="Company" /> },
};

export const LongText: Story = {
  args: {
    label: "Where did you first hear about this role, and who referred you to the hiring team?",
    error: "Keep this under 200 characters so it fits on the application’s card in the list.",
  },
};

/** GroupLabel names a group a <label> can't, such as a fieldset of date and time. */
export const Group: Story = {
  render: () => (
    <fieldset aria-labelledby="when-label" className="m-0 min-w-0 border-0 p-0">
      <GroupLabel id="when-label" required>
        Date and time
      </GroupLabel>
      <div className="flex gap-2">
        <Input aria-label="Date" defaultValue="2026-12-03" />
        <Input aria-label="Time" defaultValue="10:30" className="w-28 shrink-0" />
      </div>
    </fieldset>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Date and time" })).toBeInTheDocument();
  },
};
