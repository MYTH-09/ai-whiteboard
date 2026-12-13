import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { createRequire } from "node:module";
import { join } from "node:path";
import { baseURL, fixturePassword } from "./settings";

type Person = "owner" | "editor" | "viewer";
type Sessions = { signIn: (person: Person, page?: Page) => Promise<Page> };
const appRequire = createRequire(join(process.cwd(), "package.json"));
const fallbackFont = join(appRequire.resolve("next/package.json"), "..", "dist", "next-devtools", "server", "font", "geist-latin.woff2");

async function configureCanvasAssets(context: BrowserContext) {
  // The editor requests its native fonts from a CDN. Tests exercise layout and sync with
  // a bundled fallback so a cold browser can run without that service.
  await context.route(/^https:\/\/cdn\.tldraw\.com\/.*\.woff2(?:\?.*)?$/, (route) =>
    route.fulfill({ path: fallbackFont, contentType: "font/woff2", headers: { "Access-Control-Allow-Origin": "*" } }));
}

export const test = base.extend<{ sessions: Sessions }>({
  sessions: async ({ browser, context }, provide) => {
    const additional: BrowserContext[] = [];
    await configureCanvasAssets(context);
    try {
      await provide({
        async signIn(person, existing) {
          let page = existing;
          if (!page) {
            const isolated = await browser.newContext({ baseURL, viewport: { width: 1400, height: 900 } });
            additional.push(isolated);
            await configureCanvasAssets(isolated);
            page = await isolated.newPage();
          }
          await page.goto("/login");
          await page.getByLabel("Email address").fill(`${person}@example.test`);
          await page.getByLabel("Password", { exact: true }).fill(fixturePassword);
          await page.getByRole("button", { name: "Sign in" }).click();
          await expect(page).toHaveURL(/\/dashboard$/);
          return page;
        },
      });
    } finally {
      await Promise.all(additional.map((item) => item.close()));
    }
  },
});

export { expect };

export function canvas(page: Page) {
  return page.getByRole("region", { name: "Whiteboard canvas" });
}

export async function waitForCanvas(page: Page) {
  await expect(canvas(page).getByRole("status").filter({ hasText: /^Connected$/ })).toBeVisible();
}

export async function createBoard(page: Page, title: string) {
  await page.getByRole("button", { name: /^(New|Create) board$/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Board title").fill(title);
  await dialog.getByRole("button", { name: "Create board", exact: true }).click();
  const link = page.getByRole("link", { name: new RegExp(title) });
  await expect(link).toBeVisible();
  await link.click();
  await waitForCanvas(page);
}

export async function deleteBoard(page: Page, title: string) {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: `Actions for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete board" }).click();
  await expect(page.getByRole("link", { name: new RegExp(title) })).toHaveCount(0);
}

export async function drawStroke(page: Page) {
  await page.bringToFront();
  const area = canvas(page);
  // SDK's tool selector is stable, with coordinates relative to the canvas rather than the viewport.
  await area.getByTestId("tools.draw").click();
  const bounds = await area.locator(".tl-canvas").boundingBox();
  if (!bounds) throw new Error("Canvas has no bounding box.");
  const x = bounds.x + bounds.width * 0.4;
  const y = bounds.y + bounds.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 35, { steps: 9 });
  await page.mouse.up();
}
