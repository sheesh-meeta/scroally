import { expect, type Page } from "@playwright/test";

/** Read the bar's state from inside the element's shadow root. */
export const bar = (page: Page) =>
  page.evaluate(() => ({ ...document.querySelector("scro-ally")!.shadowRoot!.querySelector<HTMLElement>(".sb")!.dataset }));

/** Fail the test on any page error or console error. */
export function failOnErrors(page: Page): void {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error") throw new Error(m.text()); });
}

export async function open(page: Page, path = "/"): Promise<void> {
  failOnErrors(page);
  await page.goto(path);
  await expect.poll(async () => (await bar(page)).anim).toBeTruthy();
}

/** Scroll with the mouse wheel: `steps` notches of `px`. */
export async function wheel(page: Page, px: number, steps: number, gapMs: number): Promise<void> {
  await page.mouse.move(400, 400);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px);
    await page.waitForTimeout(gapMs);
  }
}
