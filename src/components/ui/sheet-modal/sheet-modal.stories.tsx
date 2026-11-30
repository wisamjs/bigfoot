import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen } from "storybook/test";
import { SheetModal } from "@/components/ui/sheet-modal/sheet-modal";
import { DESKTOP, MOBILE, NARROW } from "@/test/pages";

const meta = {
  component: SheetModal,
  args: {
    open: true,
    onClose: fn(),
    title: "Add application",
    children: <p className="m-0 text-sm">Company and title go here.</p>,
  },
} satisfies Meta<typeof SheetModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wide screens: a centred dialog with its Close button. */
export const Desktop: Story = {
  ...DESKTOP,
  play: async ({ args, userEvent }) => {
    await expect(await screen.findByRole("dialog", { name: "Add application" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** A phone: a sheet from the bottom, with a grab handle and no Close button; Escape closes it. */
export const Mobile: Story = {
  ...MOBILE,
  play: async ({ args, userEvent }) => {
    await expect(await screen.findByRole("dialog", { name: "Add application" })).toBeVisible();
    await expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const MobileLight: Story = { globals: { ...MOBILE.globals, theme: "light" } };

/** The narrowest phone, 320px. */
export const Narrow: Story = { ...NARROW };

export const Closed: Story = {
  ...DESKTOP,
  args: { open: false },
  play: async () => {
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
};
