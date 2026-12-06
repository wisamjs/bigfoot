import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, within } from "storybook/test";
import { application } from "@/test/applications";
import type { NeedsNudge, NeedsNudgeRow } from "@/lib/reports";
import { NeedsANudge } from "@/features/reports/needs-a-nudge/needs-a-nudge";

// Reports' first card, given its rows as worked out from the applications (src/lib/reports.ts).

const ghosted = (company: string, title: string, days: number): NeedsNudgeRow => ({
  kind: "ghosted",
  application: application(company.toLowerCase(), { company, title }),
  days,
});
const fernway: NeedsNudgeRow = {
  kind: "gone-quiet",
  application: application("fernway", { company: "Fernway", title: "Senior engineer" }),
  days: 15,
  round: 2,
  usually: 7,
};
const parcel = ghosted("Parcel", "Staff engineer", 34);
const quarry = ghosted("Quarry", "Senior engineer", 26);
const orbital = ghosted("Orbital", "Staff engineer", 21);

const fromHistory: NeedsNudge["usual"] = { firstReply: 18, fromHistory: true, betweenRounds: 7 };

const meta = {
  component: NeedsANudge,
  args: { needsNudge: { usual: fromHistory, nudges: [fernway, parcel, quarry, orbital] } },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: "/reports" } } },
  decorators: [(Story) => <div className="max-w-5xl">{Story()}</div>],
} satisfies Meta<typeof NeedsANudge>;

export default meta;
type Story = StoryObj<typeof meta>;

const card = (canvas: HTMLElement) => within(canvas).getByRole("region", { name: "Past your usual wait" });

export const BothKinds: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const region = card(canvasElement);
    await expect(
      within(region).getByText(
        "9 in 10 of your first replies come within 18 days, and your rounds are usually 7 days apart. Follow up once, or close it and stop waiting.",
      ),
    ).toBeVisible();
    const rows = within(within(region).getByRole("list", { name: "Applications past your usual wait" })).getAllByRole("listitem");
    await expect(rows[0]).toHaveTextContent(/^Fernway, Senior engineer: nothing since round 2, for 15 days/);
    await expect(within(rows[0]).getByRole("link", { name: "Open Fernway" })).toHaveAttribute("href", "/applications/fernway");
    await expect(rows[1]).toHaveTextContent(/^Parcel, Staff engineer: no reply in 34 days\./);
    await expect(within(region).queryByRole("link", { name: /^Show all/ })).not.toBeInTheDocument();
    await userEvent.click(within(rows[1]).getByRole("button", { name: "Close as No response, Parcel" }));
    const dialog = await screen.findByRole("dialog", { name: "Close application" });
    await expect(within(dialog).getByRole("radio", { name: "No offer" })).toBeChecked();
    await expect(within(dialog).getByRole("combobox", { name: "Cause" })).toHaveTextContent("No response");
  },
};

export const OnlyGhosted: Story = {
  args: { needsNudge: { usual: { ...fromHistory, betweenRounds: null }, nudges: [parcel, quarry] } },
  play: async ({ canvasElement }) => {
    await expect(
      within(card(canvasElement)).getByText(
        "9 in 10 of your first replies come within 18 days. Follow up once, or close it and stop waiting.",
      ),
    ).toBeVisible();
  },
};

export const MoreThanFour: Story = {
  args: { needsNudge: { usual: fromHistory, nudges: [fernway, parcel, quarry, orbital, ghosted("Kestrel", "Engineer", 19)] } },
  play: async ({ canvasElement }) => {
    const region = card(canvasElement);
    await expect(within(region).getAllByRole("listitem")).toHaveLength(4);
    await expect(within(region).getByRole("link", { name: "Show all 5 in applications" })).toHaveAttribute(
      "href",
      "/applications?progress=ghosted",
    );
  },
};

export const FewHeardBack: Story = {
  args: {
    needsNudge: { usual: { firstReply: 14, fromHistory: false, betweenRounds: null }, nudges: [ghosted("Parcel", "Staff engineer", 16)] },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(card(canvasElement)).getByText(
        "No reply in 14 days usually means no reply at all. Follow up once, or close it and stop waiting.",
      ),
    ).toBeVisible();
  },
};

export const NothingPastTheWait: Story = {
  args: { needsNudge: { usual: fromHistory, nudges: [] } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("region")).not.toBeInTheDocument();
  },
};

const LONG = "Principal Platform Reliability Engineer, Developer Experience";

export const OnAPhone: Story = {
  args: {
    needsNudge: {
      usual: fromHistory,
      nudges: [{ ...fernway, application: { ...fernway.application, title: LONG } }, ghosted("Brightwater Analytics Collective", LONG, 34)],
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(canvasElement.clientWidth);
  },
};

export const OnAPhoneLight: Story = { ...OnAPhone, globals: { ...OnAPhone.globals, theme: "light" } };
