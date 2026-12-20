import { expect, type Page } from "@playwright/test";

/** Read the state of the bar and its leading ally. Defaults to the page's ally (#scroally), or the only one. */
export const bar = (page: Page, selector?: string) =>
  page.evaluate((sel) => {
    const host = sel ? document.querySelector(sel) : document.querySelector("#scroally") ?? document.querySelector("scro-ally");
    const root = host!.shadowRoot!;
    const ally = root.querySelector<HTMLElement>(".sa-ally:not(.companion)")!;
    return { ...root.querySelector<HTMLElement>(".sa")!.dataset, ...ally.dataset };
  }, selector);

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

/** Scroll the page with the mouse wheel: `steps` notches of `px`. The pointer sits in the empty left margin, away from scroll boxes. */
export async function wheel(page: Page, px: number, steps: number, gapMs: number): Promise<void> {
  await page.mouse.move(10, 400);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px);
    await page.waitForTimeout(gapMs);
  }
}
