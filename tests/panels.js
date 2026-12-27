// End-to-end test using the rendered controls in a real offline browser.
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
      viewport: { width: 1320, height: 810 },
    }),
    errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text());
      errors.push(m.text());
    }
  });
  const frame = () =>
    p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
  const key = async (x) => {
    await p.keyboard.press(x);
    await frame();
  };
  const snap = async (name) => {
    await frame();
    await p.screenshot({ path: "cache/panel-" + name + ".jpg", quality: 94 });
  };
  const hover = async (x, y) => {
    await p.mouse.move(x, y);
    return p
      .locator("#tip")
      .evaluate((e) => [e.hidden ? "" : e.dataset.control, e.innerText]);
  };
  const check = async (id, x, y, click = false) => {
    const value = await hover(x, y);
    if (value[0] !== id) {
      errors.push(id + " saw " + value[0]);
      console.log("MISS", id, x, y, value);
      return;
    }
    if (click) {
      await p.mouse.click(x, y);
      await frame();
      const next = await hover(x + 1, y + 1);
      console.log(id, value[1], next[1]);
      if (value[1] === next[1]) errors.push("unchanged " + id);
    }
  };
  await p.goto(pathToFileURL(resolve("Skyport.html")).href);
  await key("1");
  await key("e");
  await snap("front");
  const dials = {
    baro: 216,
    range: 271,
    brightness: 331,
    speed: 427,
    heading: 553,
    altitude: 681,
    vs: 809,
    autobrake: 917,
    flaps: 983,
    dim: 1077,
  };
  for (const [id, x] of Object.entries(dials))
    await check(
      id,
      x,
      ["speed", "heading", "altitude", "vs"].includes(id) ? 552 : 540,
    );
  for (const [id, x] of [
    ["ap", 619],
    ["app", 877],
    ["athr", 373],
    ["fd", 1027],
  ])
    await check(id, x, 534);
  for (const [id, x, y] of [
    ["park", 130, 610],
    ["taxiLight", 130, 654],
    ["landingLight", 130, 700],
    ["wiper", 130, 744],
    ["gear", 1188, 605],
    ["spoilers", 1188, 652],
    ["reverse", 1188, 701],
    ["running", 1188, 744],
  ])
    await check(id, x, y);
  await check("heading", 554, 551, true);
  await check("altitude", 682, 551, true);
  await check("baro", 220, 540, true);
  await check("enginePage", 835, 655, true);
  await check("ndMode", 583, 640, true);
  await check("standbyPage", 1036, 673, true);
  await check("fd", 330, 663, true);
  await p.mouse.move(20, 400);
  await snap("electric");
  await key("0");
  const rows = [
    [
      ["battery", 442, 235],
      ["genLeft", 607, 286],
      ["genRight", 747, 329],
      ["busTest", 876, 367],
    ],
    [
      ["engineLeft", 412, 355],
      ["engineRight", 575, 398],
      ["flood", 713, 432],
      ["backlight", 845, 465],
    ],
    [
      ["navLight", 378, 469],
      ["beacon", 541, 508],
      ["strobe", 685, 530],
      ["wiper", 825, 560],
    ],
    [
      ["taxiLight", 350, 576],
      ["landingLight", 508, 598],
      ["park", 657, 620],
      ["gear", 801, 643],
    ],
  ];
  for (const row of rows) for (const [id, x, y] of row) await check(id, x, y);
  await check("taxiLight", 350, 576, true);
  await check("strobe", 685, 530, true);
  await check("genLeft", 607, 286, true);
  await check("genRight", 747, 329, true);
  await check("battery", 442, 235, true);
  await key("1");
  await snap("unpowered");
  await key("0");
  await check("battery", 442, 235, true);
  await check("genRight", 747, 329, true);
  await check("genLeft", 607, 286, true);
  await p.mouse.move(20, 400);
  await snap("overhead");
  await key("-");
  await check("flaps", 836, 393, true);
  await check("park", 594, 566, true);
  await check("spoilers", 483, 398, true);
  await check("throttle", 724, 415, true);
  await p.mouse.move(20, 400);
  await snap("thrust");
  await key("l");
  await check("app", 875, 535, true);
  await p.mouse.move(20, 400);
  await snap("approach");
  await check("app", 875, 535, true);
  await check("ap", 620, 535, true);
  await check("athr", 374, 535, true);
  await check("athr", 374, 535, true);
  await check("altitude", 682, 552, true);
  await check("heading", 554, 552, true);
  await check("speed", 427, 552, true);
  await check("vs", 809, 552, true);
  await key("Escape");
  await p.getByRole("button", { name: "冷舱练习" }).click();
  await frame();
  await snap("cold");
  await check("battery", 442, 235, true);
  await check("engineLeft", 412, 355, true);
  await check("engineRight", 575, 398, true);
  await key("v");
  await key("v");
  await key("1");
  await p.waitForFunction(
    () =>
      document.getElementById("flight").textContent.includes("松开停机刹车"),
    null,
    { timeout: 30000 },
  );
  await key("v");
  await check("park", 130, 610, true);
  await key("-");
  await p.mouse.move(724, 415);
  await p.mouse.down();
  await p.mouse.move(724, 376, { steps: 5 });
  await p.mouse.up();
  await key("=");
  await check("tiller", 583, 261);
  await check("stick", 419, 309);
  await check("brake", 804, 572);
  await p.mouse.move(583, 261);
  await p.mouse.down();
  await p.mouse.move(635, 267, { steps: 4 });
  await p.waitForTimeout(1200);
  await p.mouse.up();
  await key("1");
  await snap("started");
  assert.match(
    await p.locator("#flight").textContent(),
    /沿绿色|沿箭头|转向|微调|偏离/,
  );
  await p.mouse.move(553, 551);
  const hdg = await hover(553, 551);
  await p.mouse.wheel(0, -70);
  await frame();
  assert.notEqual((await hover(554, 551))[1], hdg[1]);
  await p.mouse.click(553, 551, { button: "right" });
  await frame();
  assert.equal((await hover(554, 552))[1], hdg[1]);
  assert.deepEqual(errors, []);
  console.log("Passed pointer checks");
} finally {
  await b.close();
}
