import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";
import { Label } from "@/components/ui/label/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select/select";

const CATEGORIES = ["Recruiter screen", "Technical", "System design", "Behavioural", "Culture", "People management"];

type Props = {
  options?: string[];
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  grouped?: boolean;
  onValueChange: (value: string) => void;
};

/** A labelled Select that holds its value, as a form would. */
function Controlled({ options = CATEGORIES, value: initial = "", placeholder, disabled, invalid, grouped, onValueChange }: Props) {
  const [value, setValue] = useState(initial);
  const items = (list: string[]) =>
    list.map((option) => (
      <SelectItem key={option} value={option}>
        {option}
      </SelectItem>
    ));
  return (
    <div className="max-w-sm">
      <Label htmlFor="category" className="mb-2">
        Category
      </Label>
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          setValue(next);
          onValueChange(next);
        }}
      >
        <SelectTrigger id="category" aria-invalid={invalid || undefined}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {grouped ? (
            <>
              <SelectGroup>
                <SelectLabel>In progress</SelectLabel>
                {items(options.slice(0, 3))}
              </SelectGroup>
              <SelectGroup>
                <SelectLabel>Done</SelectLabel>
                {items(options.slice(3))}
              </SelectGroup>
            </>
          ) : (
            items(options)
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

const meta = {
  component: Controlled,
  args: { value: "Technical", onValueChange: fn() },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Nothing chosen yet: the placeholder in the body colour. */
export const Empty: Story = { args: { value: "", placeholder: "Choose an application" } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

/** Opens on click; the chosen item is ticked, and picking one closes the list and shows it. */
export const Open: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Category" }));
    const listbox = await screen.findByRole("listbox");
    await expect(listbox).toBeVisible();
    const content = listbox.closest<HTMLElement>('[data-slot="select-content"]')!;
    await waitFor(() => expect(getComputedStyle(content).opacity).toBe("1"));
    await userEvent.click(screen.getByRole("option", { name: "System design" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(canvas.getByRole("combobox", { name: "Category" })).toHaveTextContent("System design");
    await expect(args.onValueChange).toHaveBeenCalledWith("System design");
  },
};

/** Reached with Tab, opened with Enter, and moved through with the arrow keys. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("combobox", { name: "Category" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.onValueChange).toHaveBeenCalledWith("System design");
  },
};

/** Choices under headings, as Add interview's applications are: In progress, then Done. */
export const Grouped: Story = {
  args: { grouped: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Category" }));
    await expect(await screen.findByText("Done")).toBeVisible();
  },
};

export const Disabled: Story = { args: { disabled: true } };

/** Danger border; Field puts the error under it. */
export const Invalid: Story = { args: { invalid: true, value: "", placeholder: "Choose an application" } };

/** A long choice is cut to one line in the field, and wraps in the open list. */
export const LongText: Story = {
  args: {
    options: ["Northwind Traders · Senior Staff Software Engineer, Developer Platform and Internal Tools", ...CATEGORIES],
    value: "Northwind Traders · Senior Staff Software Engineer, Developer Platform and Internal Tools",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("combobox", { name: "Category" }));
    await expect(await screen.findByRole("option", { name: /^Northwind/ })).toBeVisible();
  },
};
