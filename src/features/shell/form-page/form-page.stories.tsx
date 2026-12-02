import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Badge } from "@/components/ui";
import { user } from "@/test/pages";
import { FormPage, TitleBlock } from "@/features/shell/form-page/form-page";

const meta = {
  component: FormPage,
  args: {
    user,
    title: "Add interview",
    subtitle: "For an application you’re tracking.",
    onAddPage: true,
    children: <p className="m-0 type-body text-body">The form goes here.</p>,
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof FormPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Add interview" })).toBeVisible();
    await expect(canvas.getByText("For an application you’re tracking.")).toBeVisible();
    await expect(within(canvas.getByRole("main")).getByRole("link", { name: /Home/ })).toHaveAttribute("href", "/home");
    await expect(canvas.getByText("The form goes here.")).toBeVisible();
  },
};

export const Loading: Story = {
  args: { user: undefined, children: undefined },
  play: async ({ canvas }) => {
    // Without the form there's nothing to throw away, so the card stands empty.
    await expect(canvas.getByRole("heading", { level: 1, name: "Add interview" })).toBeVisible();
    await expect(canvas.queryByText("The form goes here.")).not.toBeInTheDocument();
  },
};

export const WithBadgeAndNotice: Story = {
  args: {
    badge: <Badge>Sample</Badge>,
    notice: <p className="m-0 type-body text-heading">This posting was deleted.</p>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sample")).toBeVisible();
    await expect(canvas.getByText("This posting was deleted.")).toBeVisible();
  },
};

function Guard({ children }: { children: ReactNode }) {
  return <div data-testid="guard">{children}</div>;
}

export const Guarded: Story = {
  args: { guard: Guard },
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId("guard")).toContainElement(canvas.getByText("The form goes here."));
  },
};

export const Wide: Story = {
  args: { wide: true, children: <h1 className="m-0 type-page-title text-heading">Lumen Bio</h1> },
  play: async ({ canvas }) => {
    // A wide page draws its own heading and cards in place of the title and form card.
    await expect(canvas.getByRole("heading", { level: 1, name: "Lumen Bio" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Add interview" })).not.toBeInTheDocument();
  },
};

export const LongTitle: Story = {
  args: { title: "Add an interview for the Senior Engineering Manager, Machine Learning Platform role" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: Default.play,
};

export const Title: Story = {
  render: () => <TitleBlock title="Save posting" subtitle="Keep a job you might apply for." badge={<Badge>New</Badge>} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Save posting" })).toBeVisible();
    await expect(canvas.getByText("New")).toBeVisible();
  },
};
