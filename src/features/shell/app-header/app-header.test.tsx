/* eslint-disable testing-library/no-node-access --
   Skeleton shapes are aria-hidden, with no role or text, so queries by role or text cannot
   reach them; this test counts them in the DOM. */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { signOutAction } from "@/app/actions";
import { AppHeader } from "@/features/shell/app-header/app-header";
import { initials } from "@/components/shared";

vi.mock("@/app/actions", () => ({ signInWithGoogle: vi.fn(), signOutAction: vi.fn() }));
vi.mock("next/navigation", () => import("@/test/navigation"));

/** The wide screen's + Add, which opens a menu; the phone's floating + opens a drawer. */
const wideAdd = () => screen.getAllByRole("button", { name: "Add" }).find((button) => button.getAttribute("aria-haspopup") === "menu")!;

const user = { id: "u1", name: "Wisam Zaghal", firstName: "Wisam", email: "w@example.test", image: null };

describe("AppHeader", () => {
  it("prefetches the Account page, whose one link waits inside the closed menu (BIG-205)", () => {
    render(<AppHeader user={user} current="/home" />);
    expect(vi.mocked(useRouter().prefetch).mock.calls.map(([href]) => href)).toContain("/account");
  });

  it("prefetches the add pages, whose links wait inside the closed + menus (BIG-272)", () => {
    render(<AppHeader user={user} current="/home" />);
    expect(vi.mocked(useRouter().prefetch).mock.calls.map(([href]) => href)).toEqual(
      expect.arrayContaining(["/applications/new", "/applications/new?save=posting", "/interviews/new"]),
    );
  });

  it("opens the + Add menu in the header: Add application, Save posting (BIG-305), then Add interview (BIG-272)", async () => {
    const pointer = userEvent.setup();
    render(<AppHeader user={user} current="/home" />);
    await pointer.click(wideAdd());
    const menu = screen.getByRole("menu");
    expect(screen.getByRole("banner")).toContainElement(menu);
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

  it("has no dark mode toggle of its own, and Dark mode in the avatar's menu keeps it open (BIG-272)", async () => {
    const pointer = userEvent.setup();
    render(<AppHeader user={user} current="/home" />);
    expect(screen.queryByRole("button", { name: "Dark mode" })).not.toBeInTheDocument();
    await pointer.click(screen.getByRole("button", { name: "Account menu, Wisam Zaghal" }));
    const items = [...screen.getByRole("menu").querySelectorAll('[role^="menuitem"]')];
    expect(items.map((item) => item.textContent)).toEqual(["Account", "Dark mode", "Sign out"]);
    const dark = items[1];
    expect(dark).toHaveAttribute("role", "menuitemcheckbox");
    expect(dark).toHaveAttribute("aria-checked", "false");
    await pointer.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(dark).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await pointer.click(dark);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("opens the avatar's menu: who is signed in, Account and Sign out", async () => {
    const pointer = userEvent.setup();
    render(<AppHeader user={user} current="/home" />);
    const trigger = screen.getByRole("button", { name: "Account menu, Wisam Zaghal" });
    expect(trigger).toHaveTextContent("WZ");

    await pointer.click(trigger);
    const menu = screen.getByRole("menu");
    expect(within(menu).getByText("w@example.test")).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Account" })).toHaveAttribute("href", "/account");
    await pointer.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(signOutAction).toHaveBeenCalled();
  });

  it("opens the phone's menu over the page: who is signed in, Home, applications, interviews, Account, and Sign out, the current page marked (BIG-262, BIG-308)", async () => {
    const pointer = userEvent.setup();
    // A phone's width: wider than that, the menu closes itself.
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    render(<AppHeader user={user} current="/applications" />);
    await pointer.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(within(menu).getByText("w@example.test")).toBeInTheDocument();
    const links = within(within(menu).getByRole("navigation", { name: "Signed in" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("aria-current")])).toEqual([
      ["Home", "/home", null],
      ["Postings", "/postings", null],
      ["Applications", "/applications", "page"],
      ["Interviews", "/interviews", null],
      ["Account", "/account", null],
    ]);
    await pointer.click(within(menu).getByRole("button", { name: "Sign out" }));
    expect(signOutAction).toHaveBeenCalled();
  });

  it("marks no page in the phone's menu on a page outside the nav, and closes it with Close", async () => {
    const pointer = userEvent.setup();
    // A phone's width: wider than that, the menu closes itself.
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    render(<AppHeader user={user} />);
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

  it("opens the menu from the keyboard", async () => {
    const keyboard = userEvent.setup();
    render(<AppHeader user={user} />);
    screen.getByRole("button", { name: /^Account menu/ }).focus();
    await keyboard.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });
});

describe("AppHeader without a user", () => {
  it("keeps the real nav and + Add, without Account, with a shape where the avatar goes", () => {
    render(<AppHeader current="/home" />);
    expect(wideAdd()).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Signed in" });
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
    expect(within(nav).queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Account menu/ })).not.toBeInTheDocument();
    expect(screen.getByRole("banner").querySelectorAll(".skeleton")).toHaveLength(1);
  });
});

describe("AppHeader's nav (BIG-256)", () => {
  it("names Home, applications, and interviews, in that order (BIG-308)", () => {
    render(<AppHeader user={user} current="/home" />);
    const nav = screen.getByRole("navigation", { name: "Signed in" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Home", "/home"],
      ["Postings", "/postings"],
      ["Applications", "/applications"],
      ["Interviews", "/interviews"],
    ]);
  });

  it("marks the Home pill current on Home", () => {
    render(<AppHeader user={user} current="/home" />);
    const nav = screen.getByRole("navigation", { name: "Signed in" });
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
  });

  it("marks the applications pill current on the applications page", () => {
    render(<AppHeader user={user} current="/applications" />);
    const nav = screen.getByRole("navigation", { name: "Signed in" });
    expect(within(nav).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("keeps Bigfoot's link to Home, which never marks itself current", () => {
    render(<AppHeader user={user} current="/home" />);
    const bigfoot = screen.getByRole("link", { name: "Bigfoot home" });
    expect(bigfoot).toHaveAttribute("href", "/home");
    expect(bigfoot).not.toHaveAttribute("aria-current");
  });
});

describe("AppHeader on a page outside the nav", () => {
  it("links the wordmark to Home", () => {
    render(<AppHeader user={user} />);
    expect(screen.getByRole("link", { name: "Bigfoot home" })).toHaveAttribute("href", "/home");
  });

  it("highlights nothing", () => {
    render(<AppHeader user={user} />);
    const nav = screen.getByRole("navigation", { name: "Signed in" });
    expect(within(nav).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("link", { name: "Applications" })).not.toHaveAttribute("aria-current");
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
