import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.HEADLESS_SHELL,
  args: [
    "--use-mock-keychain",
    "--password-store=basic",
    ...(process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"]),
    "--disable-background-networking",
  ],
});
try {
  const p = await b.newPage({
    locale: "zh-CN",
    viewport: { width: 1366, height: 820 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    console.log(m.type(), m.text().slice(0, 1500));
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(pathToFileURL(resolve("Skyport.html")).href);
  console.log(await p.locator("body").innerText());
  const snap = async (n) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: "cache/" + n + ".jpg", quality: 92 });
    console.log(n, await p.locator("body").innerText());
  };
  const press = async (k) => {
    await p.keyboard.press(k);
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
  };
  if (!process.env.CITY) await snap("start");
  await press("1");
  if (!process.env.CITY) await snap("stairs");
  if (!process.env.CITY) {
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForFunction(
      () => document.getElementById("place").textContent.includes("A320neo"),
      null,
      { timeout: 90000 },
    );
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
    await snap("deck");
    await press("j");
    await press("5");
    await press("e");
    assert.match(await p.locator("#place").textContent(), /A380/);
    await press("t");
    assert.match(await p.locator("#toast").textContent(), /先从机位/);
    await press("r");
    await snap("taximap");
    await press("r");
    assert.match(await p.locator("#flight").textContent(), /刹车/);
    await press("2");
    await snap("run");
    await press("3");
    await snap("wing");
    for (const id of [4, 5, 6, 7, 8]) await press(String(id));
    await press("1");
    await press("b");
    await p.keyboard.down("w");
    await p.waitForTimeout(1800);
    await p.keyboard.up("w");
    assert.match(await p.locator("#flight").textContent(), /滑出|转/);
    await snap("rolling");
    await press("l");
    await snap("landing");
    await press("c");
    await snap("ext");
  } else {
    await press("e");
  }
  await press("m");
  await snap("map");
  assert.equal(errors.length, 0);
  assert.match(await p.locator("body").innerText(), /区域航图/);
  await p.getByText("市区上空", { exact: true }).click();
  await snap("cityExt");
  await press("1");
  await snap("city");
  await press("m");
  await p.getByRole("button", { name: "金门大桥" }).click();
  await snap("bridge");
  assert.match(await p.locator("#flight").textContent(), /自动保持/);
  assert.equal(errors.length, 0);
} finally {
  await b.close();
}
