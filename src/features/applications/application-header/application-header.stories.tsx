import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { application, interview, posting } from "@/test/applications";
import { dayOf, on } from "@/test/pages";
import { ApplicationHeader, PostingHeader } from "@/features/applications/application-header/application-header";

const lumen = application("lumen", {
  company: "Lumen Bio",
  title: "Engineering Manager, ML Platform",
  location: "hybrid",
  office_days: 3,
  applied_on: dayOf(-26),
  is_waiting: false,
  waiting_since: null,
  interviews: [
    interview("screen", { application_id: "lumen", title: "Recruiter Screen", category: "recruiter", at: on(-17, 10) }),
    interview("deep-dive", {
      application_id: "lumen",
      title: "Technical Deep-Dive",
      category: "project_deep_dive",
      at: on(2, 11),
      completed: false,
    }),
  ],
});

const waiting = { ...lumen, interviews: [lumen.interviews[0]], is_waiting: true, waiting_since: dayOf(-5) };

const rejected = {
  ...lumen,
  status: "closed" as const,
  outcome: "rejected" as const,
  closed_on: dayOf(-2),
  interviews: [lumen.interviews[0]],
};

const alder = posting("alder", {
  company: "Alder & Finch",
  title: "Platform Engineer",
  location: "remote",
  // Noon local time, so it is Nov 17 in every time zone the stories run in.
  created_at: on(-1, 12),
});

const meta = {
  component: ApplicationHeader,
  args: { app: lumen },
  decorators: [(Story) => <main className="max-w-4xl">{Story()}</main>],
} satisfies Meta<typeof ApplicationHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Active: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Lumen Bio" })).toBeVisible();
    await expect(canvas.getByText("Engineering Manager, ML Platform · Hybrid - 3x a week")).toBeVisible();
    await expect(canvas.getByText("Interview scheduled")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Close…" })).toBeVisible();
  },
};

export const Waiting: Story = {
  args: { app: waiting },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Waiting · 5 days")).toBeVisible();
  },
};

export const WaitingOneDay: Story = {
  args: { app: { ...waiting, waiting_since: dayOf(-1) } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Waiting · 1 day")).toBeVisible();
  },
};

export const Applied: Story = {
  args: { app: { ...lumen, interviews: [], is_waiting: true, applied_on: dayOf(-7), waiting_since: dayOf(-7) } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Applied · 7 days")).toBeVisible();
    await expect(canvas.queryByText(/Waiting/)).not.toBeInTheDocument();
  },
};

export const AppliedToday: Story = {
  args: { app: { ...lumen, interviews: [], is_waiting: true, applied_on: dayOf(0), waiting_since: dayOf(0) } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Applied · today")).toBeVisible();
  },
};

export const AppliedPhone: Story = { ...Applied, globals: { viewport: { value: "mobile1", isRotated: false } } };

export const Unscheduled: Story = {
  args: { app: { ...lumen, interviews: [lumen.interviews[0], { ...lumen.interviews[1], at: null }] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Next round · date TBD")).toBeVisible();
  },
};

export const Offer: Story = {
  args: { app: { ...rejected, outcome: "offer" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Offer", { selector: "span" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Edit outcome…" })).toBeVisible();
  },
};

export const Closed: Story = {
  args: { app: rejected },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Closed · Rejected")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Edit outcome…" }));
    await expect(await canvas.findByRole("menuitem", { name: "Reopen" })).toBeVisible();
    await expect(canvas.queryByRole("menuitem", { name: "Mark Rejected" })).not.toBeInTheDocument();
  },
};

export const Sample: Story = {
  args: { app: { ...lumen, is_sample: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sample")).toBeVisible();
  },
};

export const Close: Story = {
  args: { app: waiting },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Withdrawn" }));
    await waitFor(() =>
      expect(actions.updateApplicationAction).toHaveBeenCalledWith("lumen", {
        status: "closed",
        outcome: "withdrawn",
        closed_on: dayOf(0),
      }),
    );
  },
};

export const CloseFails: Story = {
  args: { app: waiting },
  beforeEach: () => {
    mocked(actions.updateApplicationAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Rejected" }));
    await expect(await canvas.findByRole("button", { name: "Retry, Status" })).toBeVisible();
  },
};

export const CloseAsks: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Close…" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Mark Rejected" }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole("dialog", { name: "Did these interviews happen?" }),
    ).toBeVisible();
    await expect(actions.updateApplicationAction).not.toHaveBeenCalled();
  },
};

export const DeleteApplication: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Lumen Bio" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Delete application" }));
    await expect(await within(canvasElement.ownerDocument.body).findByRole("alertdialog", { name: "Delete application?" })).toBeVisible();
  },
};

export const PhoneMenu: Story = {
  args: { app: waiting },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    await expect(canvas.getByRole("button", { name: "Close…", hidden: true })).not.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Lumen Bio" }));
    const items = await canvas.findAllByRole("menuitem");
    await expect(items.map((item) => item.textContent)).toEqual([
      "Mark Offer",
      "Mark Rejected",
      "Mark Position filled",
      "Mark Withdrawn",
      "Mark No open position",
      "Mark Not the right fit",
      "Delete application",
    ]);
  },
};

export const LongText: Story = {
  args: {
    app: {
      ...lumen,
      company: "Northern Lights Software Engineering Co-operative of British Columbia",
      title: "Senior Staff Software Engineer, Developer Experience and Internal Platform Tooling",
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Northern Lights Software Engineering Co-operative of British Columbia" }),
    ).toBeVisible();
  },
};

export const LongTextOnAPhone: Story = {
  ...LongText,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const Posting: Story = {
  render: () => <PostingHeader posting={alder} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Alder & Finch" })).toBeVisible();
    await expect(canvas.getByText(/^Saved/)).toHaveTextContent("Saved Nov 17");
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /^Close…$/ })).not.toBeInTheDocument();
  },
};

export const PostingOnAPhone: Story = {
  render: () => <PostingHeader posting={alder} />,
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const markApplied = canvas.getByRole("button", { name: /^Mark applied/ });
    await expect(markApplied.getBoundingClientRect().width).toBeGreaterThan(250);
    await userEvent.click(canvas.getByRole("button", { name: "More actions, Alder & Finch" }));
    const items = await canvas.findAllByRole("menuitem");
    await expect(items.map((item) => item.textContent)).toEqual(["Delete posting"]);
  },
};
