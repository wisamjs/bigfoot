import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, screen, waitFor, within } from "storybook/test";
import * as actions from "@/app/applications/actions";
import { dayOf } from "@/test/pages";
import { MarkApplied } from "@/features/applications/mark-applied/mark-applied";

const alder = { id: "alder", company: "Alder & Finch", title: "Platform Engineer" };

const meta = {
  component: MarkApplied,
  args: { posting: alder, place: "list" },
} satisfies Meta<typeof MarkApplied>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Mark applied : Alder & Finch, Platform Engineer" })).toBeEnabled();
  },
};

export const Hover: Story = {
  parameters: { pseudo: { hover: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toBeVisible();
  },
};

export const Focus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /^Mark applied/ })).toHaveFocus();
  },
};

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await expect(dialog).toHaveTextContent("Alder & Finch, Platform Engineer, moves to your applications.");
    await expect(within(dialog).getByRole("button", { name: /^Applied, / })).toBeVisible();
    await expect(actions.markAppliedAction).not.toHaveBeenCalled();
  },
};

export const MarkFromTheList: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await waitFor(() => expect(actions.markAppliedAction).toHaveBeenCalledWith("alder", dayOf(0)));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(actions.markAppliedAndOpenAction).not.toHaveBeenCalled();
  },
};

export const MarkFromThePage: Story = {
  args: { place: "page" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await waitFor(() => expect(actions.markAppliedAndOpenAction).toHaveBeenCalledWith("alder", dayOf(0)));
    // The real action goes on to the new application's page, so the dialog waits, saving.
    await expect(within(dialog).getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect(actions.markAppliedAction).not.toHaveBeenCalled();
  },
};

export const SaveFails: Story = {
  beforeEach: () => {
    mocked(actions.markAppliedAction).mockResolvedValue({ ok: false, error: "Couldn’t reach Bigfoot’s server. Try again." });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark applied" }));
    await expect(await within(dialog).findByRole("alert")).toHaveTextContent("Couldn’t reach Bigfoot’s server. Try again.");
  },
};

export const Cancel: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(actions.markAppliedAction).not.toHaveBeenCalled();
  },
};

export const LongText: Story = {
  args: {
    posting: {
      ...alder,
      company: "Northern Lights Software Engineering Co-operative of British Columbia",
      title: "Senior Staff Software Engineer, Developer Experience and Internal Platform Tooling",
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Mark applied/ }));
    const dialog = await screen.findByRole("dialog", { name: "When did you apply?" });
    await expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  decorators: [(Story) => <div className="w-full">{Story()}</div>],
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole("button", { name: /^Mark applied/ }).getBoundingClientRect();
    await expect(button.width).toBeGreaterThan(canvasElement.getBoundingClientRect().width - 2);
  },
};
