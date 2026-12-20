import { expect, test } from "@playwright/test";
import { bar, open, wheel } from "./helpers";

test("replaces the native scrollbar and starts resting", async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe("none");
  expect(await bar(page)).toMatchObject({ ally: "rocket", anim: "hover", mode: "expand", track: "off" });
});

test("reacts to direction and speed", async ({ page }) => {
  await open(page);
  // Keep the demo's section ally out of this test.
  await page.evaluate(() => document.querySelectorAll("[data-scroally-ally]").forEach((el) => el.removeAttribute("data-scroally-ally")));
  await wheel(page, 40, 6, 60);
  await expect.poll(async () => (await bar(page)).anim).toBe("parachute");
  await wheel(page, 400, 8, 30);
  await expect.poll(async () => (await bar(page)).anim).toBe("retro-burn");
  await page.waitForTimeout(800);
  await wheel(page, -400, 8, 30);
  await expect.poll(async () => (await bar(page)).anim).toBe("boost");
});

test("works like a scrollbar: drag and expand", async ({ page }) => {
  await open(page);
  const width = page.viewportSize()!.width;
  await page.mouse.move(width - 4, 300);
  await expect.poll(async () => (await bar(page)).expanded).toBe("true");

  const box = await page.evaluate(() => {
    const r = document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.shadowRoot!.querySelector(".sa-ally:not(.companion)")!.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x, box.y + 150, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
});

test("every ally can play every animation", async ({ page }) => {
  await open(page);
  const allies = await page.$$eval("#allies-pick [data-ally]", (buttons) => buttons.map((b) => (b as HTMLElement).dataset.ally!));
  expect(allies).toHaveLength(9);
  for (const ally of allies) {
    await page.click(`#allies-pick [data-ally="${ally}"]`);
    const plays = await page.evaluate(() => document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.preview(null));
    expect(plays.length, ally).toBeGreaterThan(6);
    for (const play of plays) {
      await page.evaluate((p) => document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.preview(p), play);
      expect((await bar(page)).anim).toBe(play);
    }
    await page.evaluate(() => document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.preview(null));
    // The art is really drawn: its shapes have a size on screen.
    const drawn = () =>
      page.evaluate(() => {
        const shapes = document.querySelector("#scroally")!.shadowRoot!.querySelectorAll(".p-root path, .p-root circle, .p-root ellipse");
        return [...shapes].filter((s) => s.getBoundingClientRect().width > 1).length;
      });
    await expect.poll(drawn, { message: ally }).toBeGreaterThan(2);
  }
});

test("ally studio loads pasted art", async ({ page }) => {
  await open(page);
  await page.selectOption("#cat", "walker");
  await page.click("#template");
  await page.click("#try-art");
  await expect(page.locator("#msgs")).toContainText("Looks good");
  expect(await bar(page)).toMatchObject({ ally: "my-ally", cat: "walker" });
});

test("respects reduced motion and right-to-left pages", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect((await bar(page)).motion).toBe("reduce");
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.setAttribute("side", "auto");
    document.querySelector<HTMLElementTagNameMap["scro-ally"]>("#scroally")!.setAttribute("mode", "overlay");
  });
  expect((await bar(page)).side).toBe("left");
});
