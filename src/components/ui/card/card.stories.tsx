import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Button } from "@/components/ui/button/button";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui/card/card";

const meta = {
  component: Card,
  args: { edge: "line", className: "p-6", children: "A static card: no hover, since nothing on it is clickable." },
  argTypes: { edge: { control: "inline-radio", options: ["line", "brand", "accent", "danger"] } },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Edges: Story = {
  render: (args) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["line", "brand", "accent", "danger"] as const).map((edge) => (
        <Card key={edge} {...args} edge={edge}>
          {edge}
        </Card>
      ))}
    </div>
  ),
};

export const WithHeader: Story = {
  args: { edge: "brand", className: undefined },
  render: (args) => (
    <Card {...args} asChild>
      <section aria-labelledby="card-story-title" className="flex flex-col">
        <CardHeader>
          <CardTitle id="card-story-title">Interviews</CardTitle>
          <CardAction>
            <Button variant="secondary">Add interview</Button>
          </CardAction>
        </CardHeader>
        <p className="m-0 border-t border-line px-4 py-5 text-body sm:px-6">Content, edge to edge.</p>
      </section>
    </Card>
  ),
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("region", { name: "Interviews" });
    await expect(within(card).getByRole("button", { name: "Add interview" })).toBeVisible();
  },
};

export const WithHeaderOnPhone: Story = {
  ...WithHeader,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const LongWord: Story = {
  args: {
    className: "p-6 break-words",
    children: "https://autobook.example.com/candidate/availability/0f3a1b2c-4236-4e3c-aa51-59be2e073353",
  },
  render: (args) => (
    <div className="grid w-60 gap-4">
      <Card {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const grid = canvasElement.querySelector(".grid")!;
    const card = grid.firstElementChild!;
    await expect(card.getBoundingClientRect().width).toBeLessThanOrEqual(grid.getBoundingClientRect().width);
  },
};
