import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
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
  const t = performance.now();
  const p = await b.newPage({
    locale: "zh-CN",
    viewport: { width: 1440, height: 880 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) {
      console.log(m.text().slice(0, 300));
      if (
        m.type() === "error" ||
        /too many|texture units|GPU stalled/.test(m.text())
      )
        errors.push(m.text());
    }
  });
  p.on("request", (request) => {
    if (/^https?:/.test(request.url())) errors.push("external request");
  });
  await p.goto("file://" + resolve("Skyport.html"));
  const key = async (k) => {
    await p.keyboard.press(k);
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
  };
  const snap = async (id) => {
    await p.waitForTimeout(600);
    await p.screenshot({ path: "cache/atlas-" + id + ".jpg", quality: 95 });
  };
  const btn = (name) => p.getByRole("button", { name, exact: true }).click();
  const stats = async (name) =>
    console.log(
      name,
      await p.evaluate(
        () =>
          new Promise((res) => {
            const a = [];
            function next(t) {
              a.push(t);
              if (a.length < 42) requestAnimationFrame(next);
              else
                res({
                  fps: 40000 / (t - a[1]),
                  worst: Math.max(...a.slice(2).map((v, i) => v - a[i + 1])),
                });
            }
            requestAnimationFrame(next);
          }),
      ),
    );
  console.log("load", performance.now() - t);
  await key("3");
  await key("e");
  await snap("787");
  await key("l");
  await snap("787-approach");
  await key("y");
  await snap("787-fold");
  await key("y");
  await key("Escape");
  await btn("回到机位");
  await key("j");
  await key("1");
  await key("e");
  await stats("deck");
  await key("m");
  await snap("map");
  assert.equal(await p.locator("button.field").count(), 23);
  await p.locator("[data-action=dest3]").click();
  await snap("plan");
  await btn("全区");
  await snap("all");
  const chart = p.locator("#chart");
  const box = await chart.boundingBox();
  await p.mouse.move(box.x + 100, box.y + 140);
  await p.mouse.down();
  await p.mouse.move(box.x + 131, box.y + 173, { steps: 4 });
  await p.mouse.up();
  assert.ok(await p.locator("#drop").isDisabled());
  await p.mouse.move(box.x + 0.62 * box.width, box.y + 0.36 * box.height);
  await p.mouse.wheel(0, -220);
  await p.mouse.click(box.x + 0.62 * box.width, box.y + 0.36 * box.height);
  await btn("自选观景点");
  await key("u");
  await snap("custom");
  await key("u");
  for (const [a, label] of [
    ["sac", "萨克拉门托市区"],
    ["oak", "奥克兰市区"],
    ["port", "奥克兰港"],
    ["berkeley", "伯克利"],
    ["ocean", "蒙特雷湾"],
    ["cruz", "圣克鲁斯"],
    ["napa", "纳帕谷"],
    ["marina", "蒙特雷码头"],
    ["modesto", "莫德斯托市区"],
    ["rosa", "圣罗莎"],
    ["capitol", "州议会大厦"],
    ["delta", "斯托克顿港"],
    ["bridge", "金门大桥"],
    ["sj", "圣何塞市区"],
    ["ridge", "唐纳山口"],
    ["tahoe", "翡翠湾"],
    ["reno", "里诺市区"],
    ["yosemite", "优胜美地谷"],
    ["halfdome", "半圆顶"],
    ["fresno", "弗雷斯诺市区"],
    ["high", "万米巡航"],
    ["bigsur", "大苏尔海岸"],
    ["bixby", "比克斯比桥"],
    ["morro", "莫罗湾"],
    ["pismo", "皮斯莫海滩"],
    ["sanDiego", "圣迭戈湾"],
    ["coronado", "科罗纳多"],
    ["laguna", "拉霍亚"],
    ["dtla", "洛杉矶市中心"],
    ["hollywood", "好莱坞山"],
    ["longbeach", "长滩港"],
    ["barbara", "圣巴巴拉海滨"],
    ["city", "市区上空"],
    ["terminal", "机场上空"],
  ]) {
    await key("m");
    await btn(label);
    await key("u");
    await snap(a);
    assert.equal(await p.locator("#screen").isVisible(), false);
    if (["city", "sac", "oak", "terminal"].includes(a)) await stats(a);
    await key("u");
  }
  for (let i = 0; i < 23; i++) {
    await key("m");
    const apt = p.locator("[data-action=dest" + i + "]");
    await apt.click();
    const code = await apt.locator("b").textContent();
    if (i >= 14) {
      await btn("机场上空");
      await key("u");
      await snap("airfield-" + code);
      await key("u");
      await key("m");
    }
    await btn("练习降落");
    await key("p");
    assert.match(
      await p.locator("#flight").textContent(),
      new RegExp("自动进近.*" + code),
    );
    if (i === 3 || i === 4 || i >= 14) await snap("practice-" + code);
  }
  assert.deepEqual(errors, []);
  console.log("Passed all regional checks");
} finally {
  await b.close();
}
