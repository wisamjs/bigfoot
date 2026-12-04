import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, within } from "storybook/test";
import type { SaveResult } from "@/hooks/use-save-status";
import { application, interview } from "@/test/applications";
import { dayOf, on } from "@/test/pages";
import { CloseDialog } from "@/features/applications/close-dialog/close-dialog";

// The Close dialog, as Close… or Edit outcome… opens it on an application page. Dates are
// counted from today, so the interview still ahead is always ahead.
/** `days` from the stories' fixed today (NOW) at `hour`:00 local time; negative is past. */
const daysFromNow = (days: number, hour = 15) => on(days, hour);

const screenRound = interview("screen", {
  application_id: "lumen",
  category: "recruiter",
  title: "Recruiter Screen",
  at: daysFromNow(-12),
});
const deepDive = interview("deep-dive", {
  application_id: "lumen",
  category: "project_deep_dive",
  title: "Technical Deep-Dive",
  at: daysFromNow(2, 11),
  completed: false,
});
const leadership = interview("leadership", {
  application_id: "lumen",
  category: "people_management",
  title: "Leadership",
  at: null,
  completed: false,
});
const lumen = application("lumen", {
  company: "Lumen Bio",
  applied_on: dayOf(-26),
  is_waiting: false,
  interviews: [screenRound, deepDive, leadership],
});

const meta = {
  component: CloseDialog,
  args: {
    app: lumen,
    open: true,
    onConfirm: fn(async (): Promise<SaveResult> => ({ ok: true })),
    onClose: fn(),
  },
} satisfies Meta<typeof CloseDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const dialog = (name = "Close application") => screen.findByRole("dialog", { name });
const closeButton = (open: HTMLElement) => within(open).getByRole("button", { name: "Close application" });

export const Defaults: Story = {
  args: { app: { ...lumen, interviews: [screenRound] } },
  play: async ({ args, userEvent }) => {
    const open = await dialog();
    await expect(within(open).getByRole("radio", { name: "No offer" })).toBeChecked();
    await expect(within(open).getByRole("combobox", { name: "Cause" })).toHaveTextContent("None");
    await expect(within(open).queryByText("What became of these interviews?")).not.toBeInTheDocument();
    await userEvent.click(closeButton(open));
    await expect(args.onConfirm).toHaveBeenCalledWith({
      status: "closed",
      outcome: "no_offer",
      cause: null,
      outcome_note: null,
      closed_on: dayOf(0),
      interviews: [],
    });
  },
};

export const CauseGroups: Story = {
  args: { app: { ...lumen, interviews: [screenRound] } },
  play: async ({ userEvent }) => {
    const open = await dialog();
    await userEvent.click(within(open).getByRole("combobox", { name: "Cause" }));
    const list = await screen.findByRole("listbox");
    await expect(
      within(list)
        .getAllByRole("group")
        .map((group) => group.querySelector("[data-slot=select-label]")?.textContent),
    ).toEqual(["They ended it", "You ended it", "Mutual"]);
    await expect(within(list).getByRole("option", { name: "No response" })).toBeVisible();
    await expect(within(list).queryByRole("option", { name: "Declined offer" })).not.toBeInTheDocument();
  },
};

export const NoResponse: Story = {
  args: { app: { ...lumen, interviews: [] }, cause: "no_response" },
  play: async () => {
    const open = await dialog();
    await expect(within(open).getByRole("radio", { name: "No offer" })).toBeChecked();
    await expect(within(open).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
  },
};

export const OfferDeclined: Story = {
  args: { app: { ...lumen, interviews: [screenRound] } },
  play: async ({ args, userEvent }) => {
    const open = await dialog();
    await userEvent.click(within(open).getByRole("radio", { name: "Offer" }));
    await userEvent.click(within(open).getByRole("combobox", { name: "Cause" }));
    const list = await screen.findByRole("listbox");
    await expect(within(list).queryByText("They ended it")).not.toBeInTheDocument();
    await expect(
      within(list)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["None", "Accepted", "Declined offer"]);
    await userEvent.click(within(list).getByRole("option", { name: "Declined offer" }));
    await userEvent.click(closeButton(open));
    await expect(args.onConfirm).toHaveBeenCalledWith(expect.objectContaining({ outcome: "offer", cause: "declined_offer" }));
  },
};

export const WithInterviews: Story = {
  play: async ({ args, userEvent }) => {
    const open = await dialog();
    await expect(within(open).getByRole("heading", { name: "What became of these interviews?" })).toBeVisible();
    const deep = within(open).getByRole("radiogroup", { name: "Round 2 · Technical Deep-Dive" });
    await expect(within(deep).getByRole("radio", { name: "Cancelled" })).toBeChecked();
    await expect(within(deep).getByRole("radio", { name: "Still on" })).toBeVisible();
    const tbd = within(open).getByRole("radiogroup", { name: "Round 3 · Leadership" });
    await expect(within(tbd).getByRole("radio", { name: "Cancelled" })).toBeChecked();
    await userEvent.click(closeButton(open));
    await expect(args.onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        interviews: [
          { id: "deep-dive", cancelled: true },
          { id: "leadership", cancelled: true },
        ],
      }),
    );
  },
};

export const WithInterviewsOnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const open = await dialog();
    await expect(within(open).getAllByRole("radio", { name: "Still on" })).toHaveLength(1);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const StillOn: Story = {
  play: async ({ args, userEvent }) => {
    const open = await dialog();
    await userEvent.click(within(open).getByRole("radio", { name: "Still on" }));
    await userEvent.click(closeButton(open));
    await expect(args.onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        interviews: [
          { id: "deep-dive", at: deepDive.at },
          { id: "leadership", cancelled: true },
        ],
      }),
    );
  },
};

export const HappenedNeedsADate: Story = {
  play: async ({ args, userEvent }) => {
    const open = await dialog();
    const tbd = within(open).getByRole("radiogroup", { name: "Round 3 · Leadership" });
    await userEvent.click(within(tbd).getByRole("radio", { name: "Happened" }));
    await expect(within(open).getByRole("group", { name: "When did it happen?" })).toBeVisible();
    await userEvent.click(closeButton(open));
    await expect(within(open).getByText("Enter when it happened.")).toBeVisible();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

export const EditOutcome: Story = {
  args: {
    app: {
      ...lumen,
      status: "closed",
      outcome: "no_offer",
      cause: "position_filled",
      closed_on: dayOf(-3),
      outcome_note: "They went with an internal candidate.",
      is_waiting: false,
      interviews: [screenRound],
    },
  },
  play: async ({ args, userEvent }) => {
    const open = await dialog("Edit outcome");
    await expect(within(open).getByRole("combobox", { name: "Cause" })).toHaveTextContent("Position filled");
    await expect(within(open).getByRole("textbox", { name: "Outcome note" })).toHaveValue("They went with an internal candidate.");
    await userEvent.click(within(open).getByRole("button", { name: "Save" }));
    await expect(args.onConfirm).toHaveBeenCalledWith({
      outcome: "no_offer",
      cause: "position_filled",
      outcome_note: "They went with an internal candidate.",
    });
  },
};

export const SaveFails: Story = {
  args: { onConfirm: fn(async (): Promise<SaveResult> => ({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." })) },
  play: async ({ userEvent }) => {
    const open = await dialog();
    await userEvent.click(closeButton(open));
    await expect(await within(open).findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async () => {
    const open = await dialog();
    const sheet = open.getBoundingClientRect();
    const controls = [within(open).getByRole("radiogroup", { name: "Outcome" }), within(open).getByRole("combobox", { name: "Cause" })];
    await expect(Math.min(...controls.map((control) => control.getBoundingClientRect().width))).toBeGreaterThan(sheet.width - 48);
  },
};

export const OnAPhoneLight: Story = { ...OnAPhone, globals: { ...OnAPhone.globals, theme: "light" } };

export const LongText: Story = {
  args: {
    app: {
      ...lumen,
      interviews: [
        screenRound,
        deepDive,
        { ...leadership, title: "Leadership and cross-functional collaboration with the VP of Product and the Director of Design" },
      ],
    },
  },
};
