// The Demo (GLOSSARY.md, docs/adr/0015), run as a visitor would: from Try the Demo on the landing
// page, a change on each page, kept after a reload, then Reset Demo and Leave the Demo. Not one
// request may reach FastAPI, a Server Action, the data export, or Auth.js.
import { expect, test, type Page, type Request } from "@playwright/test";
import { settled } from "./browser.mts";

/** Why `request` would reach Bigfoot's servers, or null for one the Demo may make (pages, scripts, styles). */
function serverReach(request: Request, apiBase: string): string | null {
  const url = new URL(request.url());
  if (url.origin === new URL(apiBase).origin) return "FastAPI";
  if (request.headers()["next-action"]) return "a Server Action";
  if (url.pathname.startsWith("/account/export")) return "the data export";
  if (url.pathname.startsWith("/api/auth")) return "Auth.js";
  return null;
}

/**
 * Waits for React to hydrate the page: on a cold dev server a click on a button that is there but
 * not yet hydrated, such as the sidebar's + Add, does nothing.
 */
async function ready(page: Page) {
  expect(await settled(page), `${new URL(page.url()).pathname} never settled`).toBe(true);
}

async function visit(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}

/** Opens Add application from the sidebar's + Add, as a job seeker does on a laptop. */
async function openAddApplication(page: Page) {
  await page.locator('[data-slot="sidebar"] button[aria-label="Add"]').click();
  await page.getByRole("menuitem", { name: "Add application" }).click();
}

test("the Demo works without reaching Bigfoot's servers", async ({ page }) => {
  const { apiBase } = JSON.parse(process.env.BROWSER_CHECK_SERVERS ?? "{}") as { apiBase: string };
  const reached: string[] = [];
  page.on("request", (request) => {
    const why = serverReach(request, apiBase ?? "http://localhost:8000");
    if (why) reached.push(`${why}: ${request.method()} ${request.url()}`);
  });

  // Try the Demo, beside Find your Bigfoot on the landing page.
  await visit(page, "/");
  await page.locator("#top").getByRole("link", { name: "Try the Demo" }).click();
  await expect(page).toHaveURL(/\/demo\/home$/);
  await ready(page);
  await expect(page.getByText("View all interviews")).toBeVisible();

  // Home: Add application, as a dialog over the page.
  await openAddApplication(page);
  await page.locator('[role="dialog"] input[id$="-company"]').fill("Acme Corp");
  await page.locator('[role="dialog"] input[id$="-title"]').fill("Frontend Engineer");
  await page.locator('[role="dialog"] button[type="submit"]', { hasText: "Add application" }).click();
  await expect(page).toHaveURL(/\/demo\/applications\?added=/);
  await expect(page.locator("main").getByText("Acme Corp")).toBeVisible();

  // An application page, then Add interview's page: a Date TBD interview.
  await visit(page, "/demo/applications/demo-application-05");
  await page.locator("main").getByRole("link", { name: "Add interview" }).click();
  await expect(page).toHaveURL(/\/demo\/interviews\/new\?application=demo-application-05$/);
  await page.locator('input[id$="-title"]').fill("Phone screen");
  await page.locator('button[id$="-unscheduled"]').click();
  await page.locator('input[id$="-participants-first-role"]').fill("Recruiter");
  await page.locator('button[type="submit"]', { hasText: "Add interview" }).click();
  await expect(page).toHaveURL(/\/demo\/applications\/demo-application-05$/);
  await expect(page.locator("main").getByRole("heading", { name: "Round 1 · Phone screen" })).toBeVisible();

  // An interview page: interview notes.
  await visit(page, "/demo/applications/demo-application-09/interviews/demo-application-09-i1");
  await page.locator('button[aria-label="Edit interview notes"]').click();
  await page.locator('textarea[id^="what_they_asked-"]').fill("They want a portfolio review next.");
  await page.locator("main").getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("main").getByText("They want a portfolio review next.")).toBeVisible();

  // Interviews: Add application from a Posting link fills in a made-up company and title.
  await visit(page, "/demo/interviews");
  await openAddApplication(page);
  await page.getByRole("textbox", { name: "Posting link" }).fill("https://jobs.ashbyhq.com/northwind/product-designer");
  await page.locator('[role="dialog"]').getByRole("button", { name: "Save posting" }).click();
  await expect(page).toHaveURL(/\/demo\/postings/);
  await expect(page.getByRole("link", { name: "Open Northwind", exact: true })).toHaveAttribute("href", /^\/demo\/postings\//);

  // The postings list: Mark applied, whose toast opens the new application.
  await page.getByRole("button", { name: /Mark applied.*Northwind/ }).click();
  await page.locator('[role="dialog"]').getByRole("button", { name: "Mark applied" }).click();
  await expect(page.getByText("Applied to Northwind")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Northwind", exact: true }).last()).toHaveAttribute("href", /^\/demo\/applications\//);

  // Reports: Close as No response.
  await visit(page, "/demo/reports");
  await page
    .locator("main")
    .getByRole("button", { name: /Close as No response/ })
    .first()
    .click();
  await page.locator('[role="alertdialog"], [role="dialog"]').getByRole("button", { name: /Close/ }).last().click();
  await expect(page.locator("main").getByText("Harbourline")).toBeHidden();

  // Account: an access token, made up and shown once.
  await visit(page, "/demo/account");
  await page.locator('input[name="name"]').fill("Laptop script");
  await page.getByRole("button", { name: "Create access token" }).click();
  await expect(page.getByText("Copy your access token now")).toBeVisible();
  await expect(page.getByText(/demo_[\w-]{32}/)).toBeVisible();
  // …and a share link, renewed.
  await page.getByRole("button", { name: "Renew" }).click();
  await expect(page.getByText("Expires in 7 days")).toBeVisible();

  // A Demo share link: its passcode opens Robin's journey, and Lock asks for it again.
  await visit(page, "/demo/journey/demoFamily");
  await page.locator('input[name="passcode"]').fill("maple-syrup-trail");
  await page.getByRole("button", { name: "See Robin’s progress" }).click();
  await expect(page.getByText("Where things stand")).toBeVisible();
  await page.locator("header button[aria-expanded]").first().click();
  await page.getByRole("menuitem", { name: "Lock" }).click();
  await expect(page.locator('input[name="passcode"]')).toBeVisible();

  // Every change is still there after a reload.
  await visit(page, "/demo/applications");
  await page.reload();
  await ready(page);
  await expect(page.locator("main").getByText("Acme Corp")).toBeVisible();
  await visit(page, "/demo/applications/demo-application-05");
  await expect(page.locator("main").getByRole("heading", { name: "Round 1 · Phone screen" })).toBeVisible();

  // Reset Demo, from the banner, asks first, then puts back fresh made-up data.
  await page.getByRole("complementary", { name: "Demo" }).getByRole("button", { name: "Reset Demo" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reset Demo" }).click();
  await visit(page, "/demo/applications");
  await expect(page.getByText("Pick Closed to see")).toBeVisible();
  await expect(page.locator("main").getByText("Acme Corp")).toBeHidden();

  // Leave the Demo, from the avatar's menu, goes back to the landing page.
  await page.locator('[data-slot="sidebar"] button[aria-expanded]:not([aria-label="Add"])').click();
  await page.getByRole("menuitem", { name: "Leave the Demo" }).click();
  await expect(page).toHaveURL(/\/$/);

  expect(reached).toEqual([]);
});
