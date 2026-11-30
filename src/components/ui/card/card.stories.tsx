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

/** Each rim: the plain line, the brand tint Home's cards share, the accent a takeaway stands out in, and danger. */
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

/**
 * A section named by its heading, with its controls on the right (Home's and the journey's cards):
 * `asChild` makes the <section> the card, and its content runs edge to edge under the header.
 */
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

/** On the narrowest phone the action wraps under the title instead of squeezing it. */
export const WithHeaderOnPhone: Story = {
  ...WithHeader,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
