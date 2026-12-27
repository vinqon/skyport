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
    await p.waitForTimeout(375);
    assert.equal(errors.length, 0, errors[0]);
    await p.screenshot({
      path: "cache/" + (process.env.EFB || "efb") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };

  for (const i of [1, 2, 3, 4, 5]) {
    await key(String(i));
    await p.waitForSelector("#near");
    await key("e");
    await snap("deck" + i);
    await key("[");
    await snap("panel" + i);
    const buttonAt = async (x, y) => {
      await p.mouse.move(x, y);
      return p
        .locator("#tip")
        .evaluate((m) => (m.hidden ? null : m.dataset.control));
    };
    if (i !== 2) {
      for (const [j, x] of [395, 560, 747, 918].entries()) {
        let id = await buttonAt(x, 645);
        console.log(i, j, id);
        assert.equal(id, "tablet" + j);
        await p.mouse.click(x, 645);
        await p.mouse.move(20, 42);
        if (i === 1) await snap("page" + j);
      }
      assert.equal(await buttonAt(645, 397), "tabletMap");
      await p.mouse.click(645, 397);
      await p.locator("#chart").waitFor();
      await key("m");
    } else assert.equal(await buttonAt(645, 397), null);
    await key("Escape");
    await key("j");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
