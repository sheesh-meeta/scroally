import { expect, test } from "@playwright/test";
import { bar, open, wheel } from "./helpers";

test("a scroll box gets its own ally, and the page's ally stays put", async ({ page }) => {
  await open(page);
  const box = page.locator("#chat");
  await box.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  expect(await box.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("none");
  const boxBefore = await bar(page, 'scro-ally[for="#chat"]');
  expect(boxBefore).toMatchObject({ scope: "box", ally: "fish" });

  await box.hover();
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 30);
    await page.waitForTimeout(60);
  }
  await expect.poll(async () => (await bar(page, 'scro-ally[for="#chat"]')).anim).toBe("sink");
  expect(await box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("a horizontal ally turns to travel along the track", async ({ page }) => {
  await open(page);
  const strip = page.locator("#strip");
  await strip.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(await bar(page, 'scro-ally[for="#strip"]')).toMatchObject({ axis: "x", phase: "rest" });
  for (let i = 0; i < 8; i++) {
    await strip.evaluate((el) => el.scrollBy(40, 0));
    await page.waitForTimeout(30);
  }
  await expect.poll(async () => bar(page, 'scro-ally[for="#strip"]')).toMatchObject({ phase: "moving", heading: "end", anim: "climb" });
  await expect.poll(async () => (await bar(page, 'scro-ally[for="#strip"]')).phase, { timeout: 5000 }).toBe("rest");
});

test("a marked section swaps in its own ally", async ({ page }) => {
  await open(page);
  await page.locator(".ocean").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 200));
  await expect.poll(async () => (await bar(page)).ally).toBe("fish");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => (await bar(page)).ally).toBe("rocket");
});

test("jumps warp, and reaching the end celebrates once", async ({ page }) => {
  await open(page);
  const ends: number[] = [];
  await page.exposeFunction("onEnd", () => ends.push(Date.now()));
  await page.evaluate(() => document.querySelector("#scroally")!.addEventListener("scroally:end", () => (window as unknown as { onEnd: () => void }).onEnd()));
  await page.keyboard.press("End");
  await expect.poll(async () => (await bar(page)).jump).toBe("true");
  await expect.poll(async () => (await bar(page)).celebrate).toBe("true");
  await page.waitForTimeout(400);
  expect(ends).toHaveLength(1);
});

test("visitors can hide the ally, undo, and the choice is remembered", async ({ page }) => {
  await open(page);
  const width = page.viewportSize()!.width;
  await page.mouse.move(width - 4, 300);
  await expect.poll(async () => (await bar(page)).expanded).toBe("true");
  await page.locator("#scroally").locator(".sa-close").click();
  expect((await bar(page)).off).toBe("true");
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-scroally-hidden"))).toBe(false);
  await expect(page.locator("#scroally").locator(".sa-toast")).toBeVisible();

  await page.reload();
  await expect.poll(async () => (await bar(page)).off).toBe("true");
  await page.locator("#scroally").evaluate((el) => ((el as unknown as { enabled: boolean }).enabled = true));
  expect((await bar(page)).off).toBe("false");
});

test("night mood rests sooner; a companion follows the leader", async ({ page }) => {
  await open(page);
  await page.selectOption("#mood", "night");
  await page.selectOption("#companion", "bird");
  expect((await bar(page)).mood).toBe("night");
  const next = await page.evaluate(() => (document.querySelector("#scroally") as unknown as { nextStep(): { ms: number } }).nextStep()!.ms);
  expect(next).toBeLessThanOrEqual(700); // landing comes after 0.6 s instead of 1.2 s

  const pos = () =>
    page.evaluate(() => {
      const root = document.querySelector("#scroally")!.shadowRoot!;
      const y = (sel: string) => root.querySelector(sel)!.getBoundingClientRect().top;
      return { leader: y(".sa-ally:not(.companion)"), companion: y(".sa-ally.companion") };
    });
  await wheel(page, 120, 5, 40); // a short scroll that stays above the ocean section
  await page.waitForTimeout(1500);
  const p = await pos();
  expect(Math.abs(p.companion - p.leader)).toBeLessThan(80);
  expect(await bar(page, "#scroally")).toMatchObject({ ally: "rocket" });
});
