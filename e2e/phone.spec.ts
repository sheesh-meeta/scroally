import { expect, test } from "@playwright/test";
import { bar, open } from "./helpers";

test("works on a phone: moves with touch scrolling and is easy to grab", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.scrollBy(0, 60));
    await page.waitForTimeout(16);
  }
  await expect.poll(async () => (await bar(page)).anim).toMatch(/parachute|retro-burn/);
  await expect.poll(async () => (await bar(page)).expanded).toBe("true");

  const grab = await page.evaluate(() => {
    const char = document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.shadowRoot!.querySelector(".sa-ally:not(.companion)")!;
    const before = getComputedStyle(char, "::before");
    return Math.min(parseFloat(before.width), parseFloat(before.height));
  });
  expect(grab).toBeGreaterThanOrEqual(44);
});
