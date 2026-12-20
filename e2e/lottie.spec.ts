import { expect, test } from "@playwright/test";
import { bar, open } from "./helpers";

test("draws and animates Lottie art", async ({ page }) => {
  await open(page, "/lottie.html");
  const color = () =>
    page.evaluate(() => {
      const paths = document.querySelector("scro-ally")!.shadowRoot!.querySelectorAll(".sa-art svg path");
      const visible = [...paths].find((p) => p.getBoundingClientRect().width > 1 && getComputedStyle(p.parentElement!.parentElement!).display !== "none");
      const [r, , b] = (visible?.getAttribute("fill") ?? "").match(/\d+/g)?.map(Number) ?? [];
      return r > b ? "red" : b > r ? "blue" : null;
    });
  await expect.poll(color).toBe("red");
  await page.mouse.move(300, 300);
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(60);
  }
  expect((await bar(page)).anim).toBe("drift");
  await expect.poll(color).toBe("blue");
});
