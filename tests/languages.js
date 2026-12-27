import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("cache", { recursive: true });
const target =
  process.env.PAGES_URL || pathToFileURL(resolve("Skyport.html")).href;
const b = await chromium.launch({
  executablePath: process.env.HEADLESS_SHELL,
  args: [
    "--use-mock-keychain",
    "--password-store=basic",
    "--disable-background-networking",
    ...(process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"]),
  ],
});
try {
  const errors = [];
  const open = async (locale, blocked = false) => {
    const p = await b.newPage({
      locale,
      viewport: { width: 1440, height: 880 },
    });
    if (blocked)
      await p.addInitScript(() =>
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("unavailable", "SecurityError");
          },
        }),
      );
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.log(err.message.slice(0, 200));
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 150));
    });
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(target))
        errors.push(r.url());
    });
    await p.goto(target, { waitUntil: "domcontentloaded", timeout: 160000 });
    await p.locator("#splash").waitFor({ state: "hidden", timeout: 190000 });
    return p;
  };
  const p = await open("en-US");
  const text = (sel) => p.locator(sel).innerText();
  const press = async (k) => {
    await p.keyboard.press(k);
    await p.waitForTimeout(200);
  };
  const lang = async (loc) => {
    assert.equal(await p.locator("html").getAttribute("lang"), loc);
  };
  const select = async (value) => {
    await p.locator("#language").selectOption(value);
    await p.waitForTimeout(210);
    await lang(value === "zh" ? "zh-CN" : "en");
  };
  const pic = async (name) => {
    await p.waitForTimeout(240);
    await p.screenshot({
      path: "cache/" + (process.env.SHOTS || "lang") + "-" + name + ".jpg",
      quality: 92,
    });
    const leaks = await p.evaluate(() =>
      Array.from(document.querySelectorAll("body *"))
        .filter(
          (el) =>
            el.getClientRects().length &&
            el.tagName !== "SCRIPT" &&
            !el.closest("#languageBox"),
        )
        .flatMap((el) => [
          ...Array.from(el.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent),
          el.title,
          el.getAttribute("aria-label"),
        ])
        .filter(
          (line) => typeof line === "string" && /[\u4e00-\u9fff]/.test(line),
        ),
    );
    assert.deepEqual(leaks, [], name + " Chinese labels: " + leaks.join(","));
    console.log(name);
    assert.deepEqual(errors, []);
  };
  await lang("en");
  assert.equal(await p.locator("#language").inputValue(), "auto");
  assert.match(await text("#jumpAir"), /Fly now/);
  await pic("start");
  await press("3");
  assert.match(await text("#near"), /Board.*787/);
  await select("zh");
  assert.match(await text("#near"), /登机.*787/);
  await select("en");
  await press("e");
  assert.match(await text("#flight"), /brake/i);
  await pic("deck");
  for (const width of [1280, 1024, 1440]) {
    await p.setViewportSize({ width, height: 820 });
    const stats = await p.evaluate(() => {
      const selectors = [
        "#languageBox",
        "#sound svg",
        "#pause svg",
        "#view svg",
        "#viewName",
        "#map",
        "#help",
      ];
      return selectors.map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return [r.width, r.x, r.right];
      });
    });
    assert.ok(
      stats[1][0] > 0 &&
        stats[2][0] > 0 &&
        (stats[3][0] > 0 || stats[4][0] > 0),
    );
    assert.ok(stats.every(([, x, end]) => x >= 0 && end <= width));
    if (width !== 1440) await pic("desktop" + width);
  }
  await p.setViewportSize({ width: 1440, height: 880 });
  await press("2");
  await press("k");
  await press("]");
  await select("zh");
  assert.match(await text("#viewName"), /机尾/);
  assert.match(await text("#clouds"), /多云/);
  await select("en");
  assert.equal(await text("#timeMode"), "Sunset");
  assert.equal(await text("#viewName"), "Chase");
  await pic("taxi");
  await press("m");
  await p.locator("button.field").filter({ hasText: "KLAX" }).click();
  await p.locator("[data-action=allFields]").click();
  const box = await p.locator("#chart").boundingBox();
  await p.mouse.click(box.x + 0.67 * box.width, box.y + 0.34 * box.height);
  assert.ok(await p.locator("#drop").isEnabled());
  await pic("map");
  await select("zh");
  assert.match(await text(".field[aria-pressed=true]"), /洛杉矶/);
  assert.ok(await p.locator("#drop").isEnabled());
  await select("en");
  assert.match(await text(".field[aria-pressed=true]"), /Los Angeles/);
  assert.ok(await p.locator("#drop").isEnabled());
  await press("m");
  await press("/");
  await pic("help");
  await select("zh");
  assert.match(await text("#content"), /飞行操作/);
  await select("auto");
  await press("Escape");
  await press("o");
  await press("ArrowRight");
  assert.equal(await text("#siteLabel"), "Painted Ladies");
  await select("zh");
  assert.equal(await text("#siteLabel"), "彩绘女士");
  await select("en");
  await pic("places");
  await press("z");
  await pic("inspect");
  await press("Escape");
  await p.locator("#jumpAir").click();
  await pic("air");
  const heading = await text("#place");
  await select("zh");
  assert.match(await text("#flight"), /自动保持/);
  await select("en");
  assert.equal(heading, await text("#place"));
  assert.match(await text("#flight"), /Holding/);
  await press("Escape");
  await pic("pause");
  await p
    .getByRole("button", { name: "Practice landing", exact: true })
    .click();
  await press("p");
  await pic("final");
  await p.setViewportSize({ width: 1320, height: 810 });
  await press("1");
  await p.mouse.move(130, 744);
  assert.match(await text("#tip"), /Wipers/);
  await p.mouse.move(72, 74);
  await p.setViewportSize({ width: 1440, height: 880 });
  await select("zh");
  await p.reload({ waitUntil: "domcontentloaded", timeout: 160000 });
  await p.locator("#splash").waitFor({ state: "hidden", timeout: 190000 });
  await lang("zh-CN");
  assert.equal(await p.locator("#language").inputValue(), "zh");
  await select("auto");
  await p.close();
  const chinese = await open("zh-TW", true);
  assert.equal(await chinese.locator("html").getAttribute("lang"), "zh-CN");
  await chinese.locator("#language").selectOption("en");
  assert.match(await chinese.locator("#jumpAir").innerText(), /Fly now/);
  await chinese.close();
  assert.deepEqual(errors, []);
  console.log("Bilingual checks passed");
} finally {
  await b.close();
}
