import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import type { PrepTakeaway } from "@/lib/applications";
import { interview } from "@/test/applications";
import { on } from "@/test/pages";
import { PrepLookBack, TakeawayShowsOn } from "@/features/applications/prep-look-back/prep-look-back";

const manager = interview("manager", {
  application_id: "lumen",
  category: "hiring_manager",
  title: "Hiring Manager",
  at: on(-10, 11),
  what_they_asked: "Tell me about a time you had to let someone go.\nWhat does a good first 90 days look like here?",
  takeaway: "Lead with the decision, then the trade-off, then what I would measure.",
});

const sameApplication: PrepTakeaway = {
  rule: "same_application",
  application: { id: "lumen", company: "Lumen Bio" },
  interview: manager,
  round: 2,
};

const sameCategory: PrepTakeaway = {
  rule: "same_category",
  application: { id: "cobalt", company: "Cobalt Systems" },
  interview: interview("cobalt-design", {
    application_id: "cobalt",
    category: "system_design",
    title: "System Design",
    at: on(-30, 14),
    takeaway: "Draw the data flow before naming any service.",
  }),
  round: 3,
};

const theyAsked = {
  from: manager,
  questions: ["Tell me about a time you had to let someone go.", "What does a good first 90 days look like here?"],
};

const meta = {
  component: PrepLookBack,
  args: { lookBack: { takeaways: [sameApplication, sameCategory], theyAsked } },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
} satisfies Meta<typeof PrepLookBack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Both: Story = {
  play: async ({ canvas }) => {
    const takeaways = within(canvas.getByRole("list", { name: "Takeaways for this interview" })).getAllByRole("listitem");
    await expect(takeaways).toHaveLength(2);
    await expect(takeaways[0]).toHaveTextContent("Takeaway from Hiring Manager · Nov 8");
    await expect(takeaways[0]).toHaveTextContent("Lead with the decision, then the trade-off, then what I would measure.");
    await expect(takeaways[1]).toHaveTextContent("From your last System design · Cobalt Systems");
    await expect(canvas.getByRole("heading", { name: "They asked last time" })).toBeVisible();
    await expect(within(canvas.getByRole("list", { name: "They asked last time" })).getAllByRole("listitem")).toHaveLength(2);
  },
};

export const TakeawaysOnly: Story = {
  args: { lookBack: { takeaways: [sameApplication], theyAsked: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Takeaways for this interview" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "They asked last time" })).not.toBeInTheDocument();
  },
};

export const TheyAskedOnly: Story = {
  args: { lookBack: { takeaways: [], theyAsked } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list", { name: "Takeaways for this interview" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("heading", { name: "They asked last time" })).toBeVisible();
  },
};

export const NoLookBack: Story = {
  args: { lookBack: { takeaways: [], theyAsked: null } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".max-w-xl")).toBeEmptyDOMElement();
  },
};

export const FromAnUnscheduledInterview: Story = {
  args: { lookBack: { takeaways: [{ ...sameApplication, interview: { ...manager, at: null } }], theyAsked: null } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("listitem")).toHaveTextContent(/Takeaway from Hiring Manager(?! ·)/);
  },
};

export const LongText: Story = {
  args: {
    lookBack: {
      takeaways: [
        {
          ...sameApplication,
          interview: {
            ...manager,
            title: "Strategic Alignment with the Senior Director of Platform Engineering",
            takeaway: "https://docs.example.com/notes/2026/a-very-long-link-to-what-I-learned-from-the-strategic-alignment-round",
          },
        },
      ],
      theyAsked: {
        from: manager,
        questions: ["Walk me through https://example.com/a-very-long-link-that-they-pasted-into-the-chat-mid-call"],
      },
    },
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
};

const upcoming = interview("leadership", {
  application_id: "lumen",
  category: "people_management",
  title: "Leadership",
  at: on(2, 11),
  completed: false,
});

export const ShowsOn: Story = {
  render: () => (
    <TakeawayShowsOn
      showsOn={[
        { rule: "same_application", application: { id: "lumen", company: "Lumen Bio" }, interview: upcoming, round: 3 },
        {
          rule: "same_category",
          application: { id: "tilth", company: "Tilth" },
          interview: { ...upcoming, id: "tilth-leadership", application_id: "tilth", at: null },
          round: 2,
        },
      ]}
    />
  ),
  play: async ({ canvas }) => {
    const links = within(canvas.getByRole("list", { name: "Shows on" })).getAllByRole("link");
    await expect(links[0]).toHaveTextContent("Shows on Round 3 · Leadership, in 2 days");
    await expect(links[0]).toHaveAttribute("href", "/applications/lumen/interviews/leadership");
    await expect(links[1]).toHaveTextContent("Shows on your next People management: Tilth, date TBD");
  },
};

export const ShowsOnNothing: Story = {
  render: () => <TakeawayShowsOn showsOn={[]} />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list", { name: "Shows on" })).not.toBeInTheDocument();
  },
};
