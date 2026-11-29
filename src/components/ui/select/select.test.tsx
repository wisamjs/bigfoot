import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { chooseOption } from "@/test/select";
import { Label } from "@/components/ui/label/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select/select";

function Category({ onValueChange }: { onValueChange: (value: string) => void }) {
  return (
    <main>
      <a href="#elsewhere">Elsewhere</a>
      <Label htmlFor="category">Category</Label>
      <Select onValueChange={onValueChange}>
        <SelectTrigger id="category">
          <SelectValue placeholder="Choose a category" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="technical">Technical</SelectItem>
          <SelectItem value="culture">Culture</SelectItem>
        </SelectContent>
      </Select>
    </main>
  );
}

describe("Select", () => {
  it("is a field named by its label, showing its placeholder until a choice is made", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<Category onValueChange={onValueChange} />);
    const field = screen.getByRole("combobox", { name: "Category" });
    expect(field).toHaveTextContent("Choose a category");
    await chooseOption(user, field, "Culture");
    expect(onValueChange).toHaveBeenCalledWith("culture");
    expect(field).toHaveTextContent("Culture");
  });

  it("makes the page outside its open list inert, and gives it back on closing", async () => {
    const user = userEvent.setup();
    const { container } = render(<Category onValueChange={vi.fn()} />);
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    await screen.findByRole("listbox");
    await waitFor(() => expect(container).toHaveAttribute("inert"));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(container).not.toHaveAttribute("inert"));
    expect(screen.getByRole("link", { name: "Elsewhere" })).toBeVisible();
  });
});
