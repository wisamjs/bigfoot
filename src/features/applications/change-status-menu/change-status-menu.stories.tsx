import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui";
import type { Application } from "@/lib/applications";
import { application } from "@/test/applications";
import { dayOf } from "@/test/pages";
import { StatusMenuItems, type StatusChange } from "@/features/applications/change-status-menu/change-status-menu";

// The choices drawn in a menu, as the application page's Mark done… holds them.
function Menu({ app, onPick }: { app: Application; onPick: (change: StatusChange) => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary">{app.status === "done" ? "Change status…" : "Mark done…"}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <StatusMenuItems app={app} onPick={onPick} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const lumen = application("lumen", { company: "Lumen Bio", applied_on: dayOf(-26) });

const meta = {
  component: Menu,
  args: { app: lumen, onPick: fn() },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark done…" }));
    const items = await screen.findAllByRole("menuitem");
    await expect(items.map((item) => item.textContent)).toEqual([
      "Mark Offer",
      "Mark Rejected",
      "Mark Position filled",
      "Mark Withdrawn",
      "Mark No open position",
      "Mark Not the right fit",
    ]);
    await userEvent.click(items[1]);
    await expect(args.onPick).toHaveBeenCalledWith({ status: "done", outcome: "rejected", done_on: dayOf(0) });
  },
};

export const AppliedAfterToday: Story = {
  args: { app: { ...lumen, applied_on: dayOf(3) } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark done…" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Mark Withdrawn" }));
    await expect(args.onPick).toHaveBeenCalledWith({ status: "done", outcome: "withdrawn", done_on: null });
  },
};

export const Done: Story = {
  args: { app: { ...lumen, status: "done", outcome: "rejected", done_on: dayOf(-2) } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Change status…" }));
    const items = await screen.findAllByRole("menuitem");
    await expect(items.map((item) => item.textContent)).not.toContain("Mark Rejected");
    await expect(screen.getByRole("separator")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Reopen" }));
    await expect(args.onPick).toHaveBeenCalledWith({ status: "in_progress", outcome: null, done_on: null, outcome_note: null });
  },
};

export const ChangeOutcome: Story = {
  args: Done.args,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Change status…" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Mark Offer" }));
    await expect(args.onPick).toHaveBeenCalledWith({ status: "done", outcome: "offer" });
  },
};

export const OnAPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark done…" }));
    await expect(await screen.findByRole("menuitem", { name: "Mark Not the right fit" })).toBeVisible();
  },
};
