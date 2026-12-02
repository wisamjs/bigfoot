import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Field, GroupLabel, RequiredNote } from "@/components/ui/field/field";
import { FieldError, hintedProps, invalidProps } from "@/components/ui/field/field-error";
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

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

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

export const Error: Story = {
  args: { required: true, error: "Enter the company’s name." },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText(/Company/)).toHaveAccessibleDescription("Enter the company’s name.");
  },
};

export const WithHint: Story = {
  args: { id: "link", label: "Posting link", hint: "From Ashby or Greenhouse. Bigfoot fills in the company, title, and location." },
  render: (args) => (
    <Field {...args}>
      <Input id={args.id} type="url" {...hintedProps(args.id, args.error)} />
    </Field>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Posting link")).toHaveAccessibleDescription(/^From Ashby or Greenhouse/);
  },
};

export const WithHintError: Story = {
  ...WithHint,
  args: {
    ...WithHint.args,
    error: "Bigfoot can only read Ashby and Greenhouse postings. Check the link, or enter the company and title below.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Posting link")).toHaveAccessibleDescription(/^Bigfoot can only read/);
    await expect(canvas.queryByText(/^From Ashby or Greenhouse/)).not.toBeInTheDocument();
  },
};

export const WithStatus: Story = {
  args: { status: <SaveStatus status={{ phase: "saved", run: 1 }} label="Company" /> },
};

export const LongText: Story = {
  args: {
    label: "Where did you first hear about this role, and who referred you to the hiring team?",
    error: "Keep this under 200 characters so it fits on the application’s card in the list.",
  },
};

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

export const FieldErrorAlone: Story = {
  render: () => <FieldError id="company-error" error="Enter the company’s name." />,
  play: async ({ canvas }) => {
    const error = canvas.getByText("Enter the company’s name.").parentElement!;
    await expect(error).toHaveAttribute("id", "company-error");
    await expect(error.querySelector("svg")).toBeNull();
  },
};

export const FieldErrorWithIcon: Story = {
  render: () => <FieldError id="link-error" error="Bigfoot can only read Ashby and Greenhouse postings." icon />,
  play: async ({ canvas }) => {
    const error = canvas.getByText("Bigfoot can only read Ashby and Greenhouse postings.").parentElement!;
    await expect(error.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  },
};

export const FieldErrorNone: Story = {
  render: () => <FieldError id="company-error" error={undefined} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("#company-error")).toBeNull();
  },
};
