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
    viewport: { width: 1380, height: 840 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 700));
    }
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("external request");
  });
  await p.goto(pathToFileURL(resolve("Skyport.html")).href);
  const snap = async (name) => {
    await p.waitForTimeout(470);
    await p.screenshot({
      path: "cache/" + (process.env.VISIT || "visit") + "-" + name + ".jpg",
      quality: 93,
    });
    console.log(name);
  };
  await p.keyboard.press("o");
  assert.equal(await p.locator("#siteChoices button").count(), 16);
  for (const [i, label] of [
    "ferry",
    "ladies",
    "palace",
    "terminal",
    "island",
    "tunnel",
    "falls",
    "stadium",
    "bixby",
    "morro",
    "lax",
    "dtla",
    "hollywood",
    "griffith",
    "coronado",
    "sandiego",
  ].entries()) {
    await p.locator('[data-site="' + i + '"]').click();
    assert.ok(
      (await p.locator("#siteRef").getAttribute("href")).startsWith(
        "https://www.google.com/maps/search/",
      ),
    );
    await snap(label);
    await p.keyboard.press("u");
    await snap(label + "-clean");
    await p.keyboard.press("u");
    await p.mouse.move(590, 436);
    await p.mouse.down();
    await p.mouse.move(761, 592, { steps: 4 });
    await p.mouse.up();
    await p.mouse.wheel(0, 100);
    await p.keyboard.press("u");
    await snap(label + "-angle");
    await p.keyboard.press("u");
  }
  await p.keyboard.press("Escape");
  await p.keyboard.press("1");
  await p.waitForSelector("#near");
  await p.keyboard.press("e");
  await p.keyboard.press("m");
  await p.getByRole("button", { name: "地标近看" }).click();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("r");
  assert.equal(await p.locator("#siteLabel").innerText(), "彩绘女士");
  await p.locator("#exitVisit").click();
  await p.waitForFunction(
    () =>
      document.querySelector("#flight").textContent.includes("松开停机刹车"),
    null,
    { timeout: 8000 },
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
