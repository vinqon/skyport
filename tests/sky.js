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
      path: "cache/" + (process.env.SKY || "sky") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };
  const mode = async (text) =>
    assert.equal(await p.locator("#clouds").innerText(), text);
  await mode("散云");
  await snap("walk");
  await p.locator("#clouds").click();
  await mode("多云");
  await key("k");
  await mode("阵雨");
  await snap("rain");
  await key("k");
  await mode("晴空");
  await key("k");
  await key("1");
  await p.waitForSelector("#near");
  await key("e");
  for (const [id, label] of [
    ["bixby", "比克斯比桥"],
    ["morro", "莫罗湾"],
    ["pismo", "皮斯莫海滩"],
    ["bigsur", "大苏尔海岸"],
    ["bridge", "金门大桥"],
    ["high", "万米巡航"],
    ["valley", "优胜美地谷"],
    ["dome", "半圆顶"],
    ["fresno", "弗雷斯诺市区"],
  ]) {
    await key("m");
    await p.getByRole("button", { name: label, exact: true }).click();
    await key("u");
    await snap(id);
    if (id === "bridge" || id === "high") {
      await key("k");
      await snap(id + "-overcast");
      await key("k");
      await snap(id + "-rain");
      await key("k");
      await snap(id + "-clear");
      await key("k");
    }
    await key("u");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
