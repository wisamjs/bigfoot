import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, waitFor } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { Field } from "@/components/ui/field/field";
import { Input } from "@/components/ui/input/input";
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

/** The 375 px phone every UI change is checked at, 667 px tall. */
const PHONE = { globals: { viewport: { value: "phone", isRotated: false } } } satisfies StoryObj;

/**
 * Stands in for iOS Safari's visual viewport with the keyboard open, `keyboard` px of the bottom
 * covered: a story can't open a real keyboard. Put back after the story.
 */
function keyboardOpen(keyboard: number) {
  return () => {
    const viewport = Object.assign(new EventTarget(), {
      get height() {
        return document.documentElement.clientHeight - keyboard;
      },
      offsetTop: 0,
      scale: 1,
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
    return () => {
      Reflect.deleteProperty(window, "visualViewport");
    };
  };
}

/** A form taller than the room the keyboard leaves, as Add application's is. */
const form = (
  <div className="flex flex-col gap-4">
    {["Job posting link", "Company", "Title", "Location", "Salary"].map((label) => (
      <Field key={label} id={`story-${label}`} label={label}>
        <Input id={`story-${label}`} />
      </Field>
    ))}
    <Button>Add application</Button>
  </div>
);

/**
 * With the keyboard open (BIG-297), the sheet sits on it with its title in view, the field being
 * typed in shows above it, and the rest of the form scrolls inside the sheet.
 */
async function sitsOnTheKeyboard(keyboard: number) {
  const sheet = await screen.findByRole("dialog", { name: "Add application" });
  const doc = document.documentElement;
  await waitFor(() => expect(Math.abs(sheet.getBoundingClientRect().bottom - (doc.clientHeight - keyboard))).toBeLessThanOrEqual(1));
  await expect(screen.getByRole("heading", { name: "Add application" }).getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
  const salary = screen.getByRole("textbox", { name: "Salary" });
  salary.focus();
  await waitFor(() => expect(salary.getBoundingClientRect().bottom).toBeLessThanOrEqual(doc.clientHeight - keyboard));
  const body = sheet.querySelector(".overflow-y-auto");
  await expect(body?.scrollHeight).toBeGreaterThan(body?.clientHeight ?? 0);
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
}

/** A 375 px phone with its keyboard open over the bottom 291 px. */
export const PhoneKeyboardOpen: Story = {
  ...PHONE,
  args: { children: form },
  beforeEach: keyboardOpen(291),
  play: () => sitsOnTheKeyboard(291),
};

export const PhoneKeyboardOpenLight: Story = {
  ...PhoneKeyboardOpen,
  globals: { ...PHONE.globals, theme: "light" },
};

/** The narrowest phone, 320 px, with its keyboard open. */
export const NarrowKeyboardOpen: Story = {
  ...NARROW,
  args: { children: form },
  beforeEach: keyboardOpen(291),
  play: () => sitsOnTheKeyboard(291),
};

export const Closed: Story = {
  ...DESKTOP,
  args: { open: false },
  play: async () => {
    await expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
};
