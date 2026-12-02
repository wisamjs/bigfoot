/* eslint-disable testing-library/no-node-access --
   Skeleton shapes are aria-hidden, with no role or text, so queries by role or text cannot
   reach them; this test counts them in the DOM. */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { signOutAction } from "@/app/actions";
import { AppShell } from "@/features/shell/app-shell/app-shell";
import { initials } from "@/components/shared";

vi.mock("@/app/actions", () => ({ signInWithGoogle: vi.fn(), signOutAction: vi.fn() }));
vi.mock("next/navigation", () => import("@/test/navigation"));

/** The sidebar's + Add, which opens a menu; the header's floating + opens a drawer. */
const sidebarAdd = () => screen.getAllByRole("button", { name: "Add" }).find((button) => button.getAttribute("aria-haspopup") === "menu")!;
const sidebar = () => screen.getAllByRole("navigation", { name: "Signed in" })[0];

const user = { id: "u1", name: "Wisam Zaghal", firstName: "Wisam", email: "w@example.test", image: null };
const ACCOUNT_MENU = "Wisam Zaghal Account menu";

/** A width under 1024 px: wider than that, the header's menu closes itself. */
function underSidebarWidth() {
  vi.spyOn(window, "matchMedia").mockReturnValue({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList);
}

function Page(props: { user?: typeof user; current?: "/home" | "/applications" }) {
  return (
    <AppShell {...props}>
      <main id="main">Page</main>
    </AppShell>
  );
}

describe("AppShell", () => {
  it("prefetches the Account page, whose one link waits inside the closed menu (BIG-205)", () => {
    render(<Page user={user} current="/home" />);
    expect(vi.mocked(useRouter().prefetch).mock.calls.map(([href]) => href)).toContain("/account");
  });

  it("prefetches the add pages, whose links wait inside the closed + menus (BIG-272)", () => {
    render(<Page user={user} current="/home" />);
    expect(vi.mocked(useRouter().prefetch).mock.calls.map(([href]) => href)).toEqual(
      expect.arrayContaining(["/applications/new", "/applications/new?save=posting", "/interviews/new"]),
    );
  });

  it("puts the page and the footer in the column beside the sidebar", () => {
    render(<Page user={user} current="/home" />);
    const column = screen.getByRole("main").parentElement!.parentElement!;
    expect(column).toContainElement(screen.getByRole("contentinfo"));
    expect(column).toContainElement(screen.getByRole("banner"));
    expect(column).not.toContainElement(sidebar());
  });
});

describe("AppShell's sidebar (BIG-338)", () => {
  it("names Home under Overview, then postings, applications, and interviews under Your search", () => {
    render(<Page user={user} current="/home" />);
    const nav = sidebar();
    expect(
      within(nav)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Overview", "Your search"]);
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => [link.getAttribute("aria-label") ?? link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Bigfoot home", "/home"],
      ["Home", "/home"],
      ["Reports", "/reports"],
      ["Postings", "/postings"],
      ["Applications", "/applications"],
      ["Interviews", "/interviews"],
    ]);
  });

  it("marks the current page, never Bigfoot's link", () => {
    render(<Page user={user} current="/applications" />);
    const nav = sidebar();
    expect(within(nav).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("link", { name: "Bigfoot home" })).not.toHaveAttribute("aria-current");
  });

  it("marks nothing on a page outside it", () => {
    render(<Page user={user} />);
    expect(
      within(sidebar())
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current")),
    ).toEqual([]);
  });

  it("opens + Add: Add application, Save posting (BIG-305), then Add interview (BIG-272)", async () => {
    const pointer = userEvent.setup();
    render(<Page user={user} current="/home" />);
    await pointer.click(sidebarAdd());
    const menu = screen.getByRole("menu");
    expect(sidebar()).toContainElement(menu);
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => [item.textContent, item.getAttribute("href")]),
    ).toEqual([
      ["Add application", "/applications/new"],
      ["Save posting", "/applications/new?save=posting"],
      ["Add interview", "/interviews/new"],
    ]);
  });

  it("opens the account menu from the avatar and name: who is signed in, Account, Dark mode, and Sign out", async () => {
    const pointer = userEvent.setup();
    render(<Page user={user} current="/home" />);
    const trigger = within(sidebar()).getByRole("button", { name: ACCOUNT_MENU });
    expect(trigger).toHaveTextContent("WZ");
    await pointer.click(trigger);
    const menu = screen.getByRole("menu");
    expect(within(menu).getByText("w@example.test")).toBeInTheDocument();
    expect([...menu.querySelectorAll('[role^="menuitem"]')].map((item) => item.textContent)).toEqual(["Account", "Dark mode", "Sign out"]);
    expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await pointer.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(signOutAction).toHaveBeenCalled();
  });

  it("keeps the account menu open while Dark mode switches (BIG-272)", async () => {
    const pointer = userEvent.setup();
    render(<Page user={user} current="/home" />);
    await pointer.click(screen.getByRole("button", { name: ACCOUNT_MENU }));
    const dark = screen.getByRole("menuitemcheckbox", { name: "Dark mode" });
    expect(dark).not.toBeChecked();
    await pointer.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(dark).toBeChecked();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await pointer.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("opens the account menu from the keyboard", async () => {
    const keyboard = userEvent.setup();
    render(<Page user={user} />);
    screen.getByRole("button", { name: ACCOUNT_MENU }).focus();
    await keyboard.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
});

describe("AppShell's header", () => {
  it("holds only Bigfoot, the menu, and the floating +", () => {
    render(<Page user={user} current="/home" />);
    const header = within(screen.getByRole("banner"));
    expect(header.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
    expect(header.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Menu", "Add"]);
    expect(header.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("opens its menu: who is signed in, Home under Overview, the rest under Your search, Account, and Sign out, the current page marked (BIG-262, BIG-308)", async () => {
    const pointer = userEvent.setup();
    underSidebarWidth();
    render(<Page user={user} current="/applications" />);
    await pointer.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(within(menu).getByText("w@example.test")).toBeInTheDocument();
    const nav = within(menu).getByRole("navigation", { name: "Signed in" });
    expect(
      within(nav)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Overview", "Your search"]);
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("aria-current")])).toEqual([
      ["Home", "/home", null],
      ["Reports", "/reports", null],
      ["Postings", "/postings", null],
      ["Applications", "/applications", "page"],
      ["Interviews", "/interviews", null],
      ["Account", "/account", null],
    ]);
    await pointer.click(within(menu).getByRole("button", { name: "Sign out" }));
    expect(signOutAction).toHaveBeenCalled();
  });

  it("marks no page in its menu on a page outside the nav, and closes it with Close", async () => {
    const pointer = userEvent.setup();
    underSidebarWidth();
    render(<Page user={user} />);
    await pointer.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(
      within(menu)
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current")),
    ).toEqual([]);
    await pointer.click(within(menu).getByRole("button", { name: "Close menu" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("AppShell without a user", () => {
  it("keeps the real links and + Add, without the menus, with a shape where each goes", () => {
    render(<Page current="/home" />);
    expect(sidebarAdd()).toBeInTheDocument();
    expect(within(sidebar()).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: /Account menu/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.getByRole("banner").querySelectorAll(".skeleton")).toHaveLength(1);
    expect(sidebar().querySelectorAll(".skeleton").length).toBeGreaterThan(0);
  });
});

describe("initials", () => {
  it("takes the first and last words' first letters", () => {
    expect(initials("Wisam Zaghal")).toBe("WZ");
    expect(initials("ana de la cruz")).toBe("AC");
    expect(initials("Cher")).toBe("C");
    expect(initials("  ")).toBe("?");
  });
});
