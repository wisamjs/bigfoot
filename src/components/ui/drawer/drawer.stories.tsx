import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, waitFor } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer/drawer";

// The phone's floating + opens one (app-header.stories.tsx, PhoneAddOpen); these show the primitive.
const meta = {
  component: Drawer,
  globals: { viewport: { value: "phone", isRotated: false } },
  render: (args) => (
    <Drawer {...args}>
      <DrawerTrigger asChild>
        <Button variant="secondary">Open drawer</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>Add</DrawerTitle>
          <DrawerDescription>Add an application or an interview.</DrawerDescription>
        </DrawerHeader>
        <div className="px-4 pb-6">
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full">
              Close
            </Button>
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  ),
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

/** Open: up from the bottom edge, full width, with focus inside. */
export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open drawer" }));
    const drawer = await screen.findByRole("dialog", { name: "Add" });
    const doc = document.documentElement;
    await waitFor(() => expect(Math.abs(drawer.getBoundingClientRect().bottom - doc.clientHeight)).toBeLessThanOrEqual(1));
    await expect(drawer.getBoundingClientRect().width).toBe(doc.clientWidth);
    await waitFor(() => expect(drawer).toContainElement(document.activeElement as HTMLElement));
  },
};

/** Escape closes it, and focus goes back to the button that opened it. */
export const ClosesOnEscape: Story = {
  play: async ({ canvas, userEvent }) => {
    const opener = canvas.getByRole("button", { name: "Open drawer" });
    await userEvent.click(opener);
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(opener).toHaveFocus();
  },
};
