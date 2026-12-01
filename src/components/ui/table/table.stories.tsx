import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";
import { Card, CardHeader, CardTitle } from "@/components/ui/card/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table/table";

const meta = {
  component: Table,
  args: { flush: false, compact: false },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROWS = [
  { name: "Vercel", receives: "Your applications, as pages", where: "United States" },
  { name: "Supabase", receives: "Your applications and account", where: "United States" },
  { name: "Google", receives: "Your sign-in", where: "United States" },
];

function Rows() {
  return (
    <>
      <TableCaption className="sr-only">Service providers and what each receives</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Provider</TableHead>
          <TableHead scope="col">What it receives</TableHead>
          <TableHead scope="col">Where</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ROWS.map((row) => (
          <TableRow key={row.name}>
            <TableHead scope="row" className="font-medium text-heading">
              {row.name}
            </TableHead>
            <TableCell>{row.receives}</TableCell>
            <TableCell>{row.where}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </>
  );
}

export const Framed: Story = {
  render: (args) => (
    <Table {...args}>
      <Rows />
    </Table>
  ),
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getByRole("table", { name: "Service providers and what each receives" });
    await expect(within(table).getByRole("rowheader", { name: "Vercel" })).toBeVisible();
  },
};

export const FramedOnPhone: Story = {
  ...Framed,
  render: (args) => (
    <Table {...args} className="min-w-140" scrollLabel="Service providers">
      <Rows />
    </Table>
  ),
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const Flush: Story = {
  args: { flush: true },
  render: (args) => (
    <Card edge="brand" asChild>
      <section aria-labelledby="table-story-title" className="flex flex-col overflow-hidden">
        <CardHeader>
          <CardTitle id="table-story-title">Where things stand</CardTitle>
        </CardHeader>
        <Table {...args}>
          <Rows />
        </Table>
      </section>
    </Card>
  ),
};

export const FlushCompact: Story = { ...Flush, args: { flush: true, compact: true } };
