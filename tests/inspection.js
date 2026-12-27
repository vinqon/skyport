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
    await p.waitForTimeout(240);
    assert.equal(errors.length, 0, errors[0]);
    await p.screenshot({
      path: "cache/" + (process.env.CLOSE || "close") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };

  await p.locator("#inspect").click();
  const frame = async (label) => {
    await key("u");
    await snap(label);
    await key("u");
  };
  const choose = (name) => p.getByRole("button", { name, exact: true }).click();
  await snap("controls");
  const fleet = ["A320neo", "737-800", "787-9", "A350-900", "A380-800"];
  for (let i = 0; i < fleet.length; i++) {
    await key(String(i + 1));
    assert.ok((await p.locator("#siteLabel").innerText()).includes(fleet[i]));
    for (const [j, title] of [
      "机头",
      "风挡",
      "发动机",
      "短舱",
      "前起落架",
      "舱门",
      "机翼",
      "全机",
    ].entries()) {
      await choose(title);
      await frame(i + "-" + j);
    }
  }
  await key("o");
  assert.equal(await p.locator("#siteLabel").innerText(), "渡轮大厦");
  await key("Escape");
  await key("3");
  await p.waitForSelector("#near");
  await key("e");
  await key("z");
  assert.ok((await p.locator("#siteLabel").innerText()).includes("787-9"));
  assert.ok(await p.locator("#airframes").isHidden());
  await choose("舱门");
  await frame("door");
  await key("Escape");
  await key("m");
  await choose("万米巡航");
  await p.waitForTimeout(450);
  await key("1");
  await key("z");
  await choose("全机");
  await frame("cruise");
  assert.ok(
    !(await p.locator("#siteChoices").textContent()).includes("前起落架"),
  );
  await key("z");
  await p.waitForSelector("#flight");
  assert.equal(await p.locator("#viewName").innerText(), "驾驶舱");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
