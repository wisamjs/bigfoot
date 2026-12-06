import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { application } from "@/test/applications";
import type { Chance, OfferForecast as ForecastData } from "@/lib/reports";
import { OfferForecast } from "@/features/reports/offer-forecast/offer-forecast";

// The Now tab's forecast, given its numbers as worked out from the applications (src/lib/reports.ts).

const chance = (company: string, point: Chance["point"], value: number): Chance => ({
  application: application(company.toLowerCase(), { company }),
  point,
  chance: value,
});

const forecast: ForecastData = {
  chances: [chance("Fernway Health", "round-3", 0.34), chance("Northwind", "round-2", 0.22), chance("Maple", "round-1", 0.15)],
  tooEarly: [application("kestrel", { company: "Kestrel" }), application("brightline", { company: "Brightline" })],
  // 1 minus the chance none of the three ends in an Offer: 0.66 × 0.78 × 0.85.
  atLeastOne: 1 - 0.66 * 0.78 * 0.85,
  target: { perOffer: 22, weekly: 6, sent: 3 },
};

const meta = {
  component: OfferForecast,
  args: { forecast, tables: false },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
} satisfies Meta<typeof OfferForecast>;

export default meta;
type Story = StoryObj<typeof meta>;

const bars = (canvas: HTMLElement) =>
  within(within(canvas).getByRole("list", { name: "Chance of an Offer, by application" })).getAllByRole("listitem");

export const Forecast: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Your 3 active processes give you about a 56% chance of an Offer" })).toBeVisible();
    // Highest chance first, each heard as one sentence.
    await expect(bars(canvasElement).map((bar) => bar.querySelector(".sr-only")?.textContent)).toEqual([
      "Fernway Health, round 3 or later: 34% chance of an Offer",
      "Northwind, round 2: 22% chance of an Offer",
      "Maple, round 1: 15% chance of an Offer",
    ]);
    // Each bar's company and the point it has reached, beside it on wide screens.
    await expect(bars(canvasElement)[0].children[1]).toHaveTextContent("Fernway Health · Round 3+");
    await expect(canvas.getByText("Too early to tell: Kestrel, Brightline")).toBeVisible();
    await expect(canvas.getByText("Send 6 a week.")).toBeVisible();
    await expect(canvas.getByText("At your rates, one offer takes about 22 applications.")).toBeVisible();
    await expect(canvas.getByText(/sent this week$/)).toHaveTextContent("3 of 6 sent this week");
  },
};

export const PastTheTarget: Story = {
  args: { forecast: { ...forecast, target: { perOffer: 4, weekly: 1, sent: 3 } } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/sent this week$/)).toHaveTextContent("3 of 1 sent this week");
    // The bar shows full, never past its end.
    await expect(canvasElement.querySelector("[data-slot=progress]")).toHaveAttribute("data-state", "complete");
  },
};

export const AllTooEarly: Story = {
  args: { forecast: { ...forecast, chances: [], atLeastOne: 0 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Too early to tell what your active processes add up to" })).toBeVisible();
    await expect(canvas.queryByRole("list")).not.toBeInTheDocument();
  },
};

export const Table: Story = {
  args: { tables: true },
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getByRole("table", { name: "Chance of an Offer, by application" });
    await expect(within(table).getByRole("row", { name: "Fernway Health · Round 3+ 34%" })).toBeInTheDocument();
  },
};

/** At 375 px and 320 px, the headline wraps, each bar names its company only, and the target's lines stack. */
async function expectPhone(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const points = [...canvasElement.querySelectorAll("ul .max-sm\\:hidden")];
  await expect(points).toHaveLength(3);
  await Promise.all(points.map((point) => expect(point).not.toBeVisible()));
  const lines = ["Send 6 a week.", "At your rates, one offer takes about 22 applications."].map((text) =>
    canvas.getByText(text).getBoundingClientRect(),
  );
  const count = canvas.getByText(/sent this week$/).getBoundingClientRect();
  await expect(count.top).toBeGreaterThanOrEqual(lines[1].bottom);
  await expect(lines[1].top).toBeGreaterThanOrEqual(lines[0].bottom);
  // The headline wraps inside the card rather than running past it.
  const heading = canvas.getByRole("heading", { name: "Your 3 active processes give you about a 56% chance of an Offer" });
  await expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth);
  await expect(heading.getBoundingClientRect().right).toBeLessThanOrEqual(heading.parentElement!.getBoundingClientRect().right);
  const doc = canvasElement.ownerDocument.documentElement;
  await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => expectPhone(canvasElement),
};

export const Narrow: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => expectPhone(canvasElement),
};

export const PhoneDark: Story = { ...Phone, globals: { ...Phone.globals, theme: "dark" } };
export const Dark: Story = { ...Forecast, globals: { theme: "dark" } };
