import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Badge, toneClasses, type Tone } from "@/components/ui/badge/badge";

const tones = Object.keys(toneClasses) as Tone[];

const meta = {
  component: Badge,
  args: { children: "Technical", tone: "neutral", pill: false },
  argTypes: { tone: { control: "select", options: tones } },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Pill: Story = { args: { pill: true, children: "Sample" } };

export const AllTones: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      {tones.map((tone) => (
        <Badge key={tone} {...args} tone={tone}>
          {tone}
        </Badge>
      ))}
    </div>
  ),
};

export const LongText: Story = {
  args: { tone: "purple", children: "Hiring manager conversation with the VP of Engineering" },
  decorators: [(Story) => <div className="max-w-48">{Story()}</div>],
};

export const WithDot: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <Badge {...args} tone="warning" pill dot nowrap>
        Waiting · 13 days
      </Badge>
      <Badge {...args} tone="blue" pill dot nowrap>
        Interview scheduled
      </Badge>
      <Badge {...args} tone="success" pill dot nowrap>
        Offer
      </Badge>
    </div>
  ),
};
