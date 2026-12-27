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
    viewport: { width: 1320, height: 810 },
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
      path: "cache/" + (process.env.RAIN || "rain") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };

  await key("k");
  await key("k");
  assert.equal(await p.locator("#clouds").innerText(), "阵雨");
  await snap("apron");
  for (const i of [1, 4]) {
    await key(String(i));
    await p.waitForSelector("#near");
    await key("e");
    await snap(i + "-before");
    const toggle = async () => {
      await p.mouse.move(130, 744);
      const target = await p.locator("#tip").getAttribute("data-control");
      assert.equal(target, "wiper");
      const previous = await p.locator("#tip").innerText();
      await p.mouse.click(130, 744);
      await p.mouse.move(131, 745);
      assert.notEqual(await p.locator("#tip").innerText(), previous);
      await p.mouse.move(48, 298);
    };
    await toggle();
    await snap(i + "-wipe");
    await key("l");
    await key("p");
    await toggle();
    await snap(i + "-app");
    await key("2");
    await snap(i + "-outside");
    await key("Escape");
    await p.getByRole("button", { name: "回到机位" }).click();
    await key("j");
  }
  await key("k");
  assert.equal(await p.locator("#clouds").innerText(), "晴空");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
