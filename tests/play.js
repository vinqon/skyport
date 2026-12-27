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
    await p.waitForTimeout(640);
    assert.equal(errors.length, 0, errors[0]);
    await p.screenshot({
      path: "cache/" + (process.env.PLAY || "play") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };

  await snap("start");
  await p.locator("#jumpRunway").click();
  await snap("runway");
  assert.match(await p.locator("#flight").textContent(), /起飞|抬头|28R/);
  await key("t");
  await snap("auto");
  await key("Escape");
  await p.getByRole("button", { name: "返回机坪" }).click();
  await key("3");
  await p.waitForSelector("#near");
  await key("e");
  await p.locator("#jumpAir").click();
  await snap("cruise");
  assert.match(await p.locator("#place").textContent(), /787/);
  await key("1");
  await key("l");
  await p.keyboard.down("ArrowUp");
  await p.waitForSelector("#impactBar", { timeout: 48000 });
  await p.keyboard.up("ArrowUp");
  await snap("impact-start");
  await p.waitForFunction(
    () =>
      !document.getElementById("collisionState").textContent.includes("撞击前"),
  );
  await snap("contact");
  await p.locator("#filmFrozen").click();
  await p.locator("#language").selectOption("en");
  assert.equal(await p.locator("#filmFrozen").innerText(), "Resume");
  assert.match(await p.locator("#collisionState").innerText(), /Water impact/);
  await snap("paused-en");
  await p.locator("#language").selectOption("zh");
  await snap("paused");
  await p.locator("#finishImpact").click();
  await snap("report");
  await p.locator("#language").selectOption("en");
  assert.match(await p.locator("#content").innerText(), /Water impact/);
  await snap("report-en");
  await p.locator("#language").selectOption("zh");
  await p.getByRole("button", { name: "重看撞击" }).click();
  await p.waitForSelector("#impactBar");
  await p.locator("#recoverTime").click();
  await snap("rewind");
  assert.ok(await p.locator("#screen").isHidden());
  await key("Escape");
  await p.getByRole("button", { name: "直接上跑道" }).click();
  await snap("retry");
  assert.ok(await p.locator("#impactBar").isHidden());
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
