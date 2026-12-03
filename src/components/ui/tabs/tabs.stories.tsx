import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { Badge } from "@/components/ui/badge/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs/tabs";

type Props = {
  value?: string;
  activationMode?: "automatic" | "manual";
  disabled?: boolean;
  onValueChange: (value: string) => void;
};

/** Three tabs holding their value, the first with a warning count, as Reports' Now tab has. */
function Controlled({ value: initial = "now", activationMode, disabled, onValueChange }: Props) {
  const [value, setValue] = useState(initial);
  return (
    <Tabs
      value={value}
      activationMode={activationMode}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    >
      <TabsList aria-label="Reports">
        <TabsTrigger value="now">
          Now
          <Badge tone="warning" pill>
            5
          </Badge>
          <span className="sr-only"> need a nudge</span>
        </TabsTrigger>
        <TabsTrigger value="progress">Progress</TabsTrigger>
        <TabsTrigger value="improve" disabled={disabled}>
          Improve
        </TabsTrigger>
      </TabsList>
      <TabsContent value="now">What to do this week.</TabsContent>
      <TabsContent value="progress">How your search is going.</TabsContent>
      <TabsContent value="improve">What’s working, and where to aim.</TabsContent>
    </Tabs>
  );
}

const meta = {
  component: Controlled,
  args: { onValueChange: fn() },
} satisfies Meta<typeof Controlled>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("tab", { name: /^Now\s*5 need a nudge$/ })).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel", { name: /^Now\s*5 need a nudge$/ })).toHaveTextContent("What to do this week.");
  },
};

export const Picked: Story = { args: { value: "progress" } };

export const Hovered: Story = { parameters: { pseudo: { hover: true } } };

export const Disabled: Story = { args: { disabled: true } };

export const Keyboard: Story = {
  args: { activationMode: "manual" },
  play: async ({ args, canvas, userEvent }) => {
    // Arrow keys move between the tabs; in manual mode, Enter picks the one with focus.
    await userEvent.tab();
    await expect(canvas.getByRole("tab", { name: /^Now/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("tab", { name: "Progress" })).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("progress");
    await expect(canvas.getByRole("tabpanel", { name: "Progress" })).toBeVisible();
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvas, canvasElement }) => {
    const tabs = canvas.getAllByRole("tab").map((tab) => tab.getBoundingClientRect());
    await expect(tabs.every((tab) => tab.height >= 44)).toBe(true);
    const list = canvas.getByRole("tablist").getBoundingClientRect();
    await expect(tabs.at(-1)!.right).toBeCloseTo(list.right, 0);
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

export const Dark: Story = { globals: { theme: "dark" } };
