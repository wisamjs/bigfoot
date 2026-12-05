import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor } from "storybook/test";
import { updateApplicationAction, updatePostingAction } from "@/app/applications/actions";
import { application, posting } from "@/test/applications";
import { dayOf } from "@/test/pages";
import { DetailsCard } from "@/features/applications/details-form/details-form";

// The application page's Details card, read and edited in place; each detail saves as it's left.
// Server Actions are mocked (src/app/applications/__mocks__/actions.ts) and succeed unless a story
// says otherwise.

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  location: "hybrid",
  office_days: 3,
  salary: "$210k–$240k",
  posting_url: "https://lumenbio.example/careers/em-ml-platform",
  applied_on: dayOf(-26),
  source: "referral",
});
const alder = posting("alder", {
  company: "Alder & Finch",
  title: "Platform Engineer",
  salary: "$170k",
  posting_url: "https://jobs.ashbyhq.com/alder-finch/platform-engineer",
});

const meta = {
  component: DetailsCard,
  args: { app: lumen },
  decorators: [(Story) => <div className="max-w-md">{Story()}</div>],
} satisfies Meta<typeof DetailsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AnApplication: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "Details" })).toBeVisible();
    await expect(canvas.getByText("Applied")).toBeVisible();
    await expect(canvas.getByText("Source").nextElementSibling).toHaveTextContent("Referral");
    await expect(canvas.getByText("Hidden")).toBeInTheDocument();
    await expect(canvas.getByRole("link")).toHaveAttribute("target", "_blank");
    await expect(canvas.queryByText("Ended")).not.toBeInTheDocument();
  },
};

export const APosting: Story = {
  args: { app: alder },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Applied")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Source")).not.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: /^jobs\.ashbyhq\.com/ })).toBeVisible();
  },
};

export const MissingDetails: Story = {
  args: { app: { ...lumen, salary: null, posting_url: null } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Add salary" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add posting link" }));
    await expect(canvas.getByRole("heading", { name: "Edit details" })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("textbox", { name: /^Posting link/ })).toHaveFocus());
  },
};

export const Closed: Story = {
  args: { app: { ...lumen, status: "closed", outcome: "offer", closed_on: dayOf(-1) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Ended")).toBeVisible();
    await expect(canvas.getByText(/· Offer$/)).toBeVisible();
  },
};

export const ClosedWithACause: Story = {
  args: { app: { ...lumen, status: "closed", outcome: "no_offer", cause: "position_filled", closed_on: "2026-11-16" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Ended").nextElementSibling).toHaveTextContent("Nov 16, 2026 · No offer · Position filled");
  },
};

export const ClosedWithoutADate: Story = {
  args: { app: { ...lumen, status: "closed", outcome: "no_offer", cause: "rejected", closed_on: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Add closed date" })).toBeVisible();
  },
};

export const RevealSalary: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reveal salary" }));
    await expect(canvas.getByText("$210k–$240k")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Hide salary" })).toBeVisible();
  },
};

export const Editing: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.getByRole("heading", { name: "Edit details" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: /^Company/ })).toHaveValue("Lumen Bio");
    await expect(canvas.getByLabelText(/^Salary/)).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(canvas.getByRole("button", { name: "Edit details" })).toHaveFocus();
  },
};

export const SaveADetail: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const company = canvas.getByRole("textbox", { name: /^Company/ });
    await userEvent.clear(company);
    await userEvent.type(company, "Lumen Labs");
    await userEvent.tab();
    await waitFor(() => expect(updateApplicationAction).toHaveBeenCalledWith("lumen", { company: "Lumen Labs" }));
    await expect(await canvas.findByText("Saved")).toBeVisible();
  },
};

export const ChangeTheSource: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const source = canvas.getByRole("combobox", { name: /^Source/ });
    await expect(source).toHaveTextContent("Referral");
    await userEvent.click(source);
    await screen.findByRole("listbox");
    await userEvent.click(screen.getByRole("option", { name: "Cold contact" }));
    await waitFor(() => expect(updateApplicationAction).toHaveBeenCalledWith("lumen", { source: "cold_contact" }));
    await expect(source).toHaveTextContent("Cold contact");
  },
};

export const EditingAPosting: Story = {
  args: { app: alder },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await expect(canvas.queryByText("Applied", { selector: "label" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("combobox", { name: /^Source/ })).not.toBeInTheDocument();
    const title = canvas.getByRole("textbox", { name: /^Title/ });
    await userEvent.clear(title);
    await userEvent.type(title, "Staff Platform Engineer");
    await userEvent.tab();
    await waitFor(() => expect(updatePostingAction).toHaveBeenCalledWith("alder", { title: "Staff Platform Engineer" }));
    await expect(updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const DetailError: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    const link = canvas.getByRole("textbox", { name: /^Posting link/ });
    await userEvent.clear(link);
    await userEvent.type(link, "not a link");
    await userEvent.tab();
    await expect(link).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Done" }));
    await expect(link).toHaveFocus();
    await expect(updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const SaveFails: Story = {
  beforeEach: () => {
    mocked(updateApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    await userEvent.click(canvas.getByRole("radio", { name: "In-office" }));
    await expect(await canvas.findByRole("button", { name: "Retry, Location" })).toBeVisible();
  },
};

export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas }) => {
    // How long ago it was applied for shows from sm up only.
    await expect(canvas.getByRole("heading", { level: 2, name: "Details" })).toBeVisible();
    await expect(canvas.queryByText(/days ago/)).not.toBeVisible();
  },
};

export const PhoneEditing: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit details" }));
    // The Source Select spans the card like the text fields, and its longest choice fits.
    const source = canvas.getByRole("combobox", { name: /^Source/ }).getBoundingClientRect();
    const company = canvas.getByRole("textbox", { name: /^Company/ }).getBoundingClientRect();
    await expect(source.width).toBeCloseTo(company.width, 0);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const LongText: Story = {
  args: {
    app: {
      ...lumen,
      salary: "$210,000–$240,000 CAD base, plus equity and a signing bonus to be discussed",
      posting_url: "https://careers.northernlightssoftwareengineering.example/jobs/senior-engineering-manager-ml-platform",
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Reveal salary" }));
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};
