// Picks a choice in a Select (src/components/ui/select/select.tsx), as a job seeker would: click the
// field, then the choice in the list that opens. Its list is rendered in <body>, outside the
// form, so the choice is found on the whole page. Shared by component tests and stories.
import { screen } from "@testing-library/dom";

type Clicker = { click: (element: Element) => Promise<void> };

/** Opens `combobox` and clicks the choice named `option`. */
export async function chooseOption(user: Clicker, combobox: HTMLElement, option: string | RegExp) {
  await user.click(combobox);
  await user.click(await screen.findByRole("option", { name: option }));
}
