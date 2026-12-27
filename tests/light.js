import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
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
  const p = await b.newPage({
    locale: "zh-CN",
    viewport: { width: 1380, height: 840 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      /texture units|too many|unavailable|Unable to load|GPU stalled/i.test(
        m.text(),
      )
    ) {
      if (!errors.length) console.log(m.text().slice(0, 750));
      errors.push(m.text().slice(0, 240));
    }
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("external request");
  });
  await p.goto(pathToFileURL(resolve("Skyport.html")).href);
  const key = (k) => p.keyboard.press(k);
  const snap = async (name) => {
    await p.waitForTimeout(550);
    assert.equal(errors.length, 0, errors[0]);
    await p.screenshot({
      path: "cache/" + (process.env.LIGHT || "light") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };

  const btn = (name) => p.getByRole("button", { name, exact: true }).click();
  await snap("start");
  await p.locator("#timeMode").click();
  assert.equal(await p.locator("#timeMode").innerText(), "日落");
  await snap("sunset");
  await key("]");
  assert.equal(await p.locator("#timeMode").innerText(), "夜间");
  await snap("ramp");
  await key("Enter");
  await snap("deck");
  await key("2");
  await snap("strip");
  for (const [id, name] of [
    ["city", "市区上空"],
    ["los", "洛杉矶市中心"],
    ["cruise", "万米巡航"],
  ]) {
    await key("m");
    await btn(name);
    await key("u");
    await snap(id);
    await key("u");
  }
  await key("m");
  await p.locator("button.field").filter({ hasText: "KSAN" }).click();
  await btn("练习降落");
  await key("p");
  await snap("san");
  await key("]");
  await snap("day");
  assert.equal(await p.locator("#timeMode").innerText(), "白天");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
