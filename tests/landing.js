// The test driver supplies ordinary control inputs and skips drawing intermediate
// frames. Never write to the aircraft position, speed, attitude or waypoint.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { resolve } from "node:path";
const source =
  readFileSync("src/main.js", "utf8").replaceAll(
    "requestAnimationFrame(frame);",
    "",
  ) +
  `

window.sim=(dt)=>{
 for(let i=0;i<Math.round(dt*30);i++){
  if(flight.crash||flight.park&&flight.landed)break
  elapsed+=1/30;fly(1/30)
 }
 return {t:flight.simTime,alt:flight.y,speed:flight.speed,stall:flight.stall,ground:flight.ground,park:flight.park,roll:flight.landed?.roll,contact:flight.landed?.time,crash:flight.crash?.reason,mode:flight.autopilot}
}
window.present=(dt=0)=>{
 last=1000;frame(1000+1000*dt)
 return window.sim(0)
}
`;
const o = await build({
  stdin: { contents: source, resolveDir: resolve("src") },
  bundle: true,
  minify: true,
  write: false,
  loader: { ".jpg": "dataurl", ".png": "dataurl" },
  plugins: [
    {
      name: "terrain",
      setup(c) {
        c.onLoad({ filter: /\.bin$/ }, (a) => ({
          contents: deflateSync(readFileSync(a.path)),
          loader: "base64",
        }));
      },
    },
  ],
});
writeFileSync(
  "cache/landing-driver.html",
  readFileSync("src/shell.html", "utf8").replaceAll("/*GAME*/", () =>
    o.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  ),
);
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
    viewport: { width: 1440, height: 880 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("file://" + resolve("cache/landing-driver.html"));

  const key = async (k) => {
    await p.keyboard.press(k);
    await show();
  };
  const show = async (dt = 0) => p.evaluate((dt) => window.present(dt), dt);
  const sim = async (dt) => p.evaluate((dt) => window.sim(dt), dt);
  const shot = async (name) => {
    await show();
    await p.waitForTimeout(210);
    await show();
    await p.screenshot({
      path: "cache/" + (process.env.FILM || "rollout") + "-" + name + ".jpg",
      quality: 94,
    });
    console.log(name);
  };
  await key("Enter");
  await key("m");
  await p.locator("button.field").filter({ hasText: "KLAX" }).click();
  await p.getByRole("button", { name: "返回驾驶" }).click();
  for (let wet of [false, true]) {
    if (wet) {
      await key("k");
      await key("k");
    }
    await key("l");
    await key("p");
    await sim(96);
    await shot(wet ? "wet-final" : "dry-final");
    const end = await sim(160);
    await show();
    console.log(end);
    assert.ok(end.park && end.roll > 350 && !end.crash && end.ground);
    await p.locator("#watchLanding").click();
    await show();
    await p.locator("#filmTouch").click();
    const label = wet ? "wet" : "dry";
    const mark = await p.locator("#scrub").inputValue();
    await p.locator("#language").selectOption("en");
    await show();
    assert.equal(await p.locator("#scrub").inputValue(), mark);
    assert.match(
      await p.locator("#filmRoll").innerText(),
      wet ? /Wet runway/ : /Dry runway/,
    );
    assert.equal(await p.locator("#filmPlay").innerText(), "Play");
    await shot(label + "-english");
    await p.locator("#language").selectOption("zh");
    await show();
    assert.equal(await p.locator("#scrub").inputValue(), mark);
    await shot(label + "-touch");
    await p.locator('[data-camera="1"]').click();
    for (let i = 0; i < 4; i++) await key("ArrowRight");
    await shot(label + "-chase");
    await p.locator('[data-camera="2"]').click();
    await shot(label + "-gear");
    await key("ArrowLeft");
    await key("ArrowLeft");
    await p.locator('[data-camera="0"]').click();
    await shot(label + "-pan");
    await p.locator("#filmRate").click();
    await key("Space");
    await show(0.1);
    await key("Space");
    await key("4");
    await shot(label + "-top");
    const still = await show();
    assert.equal(still.t, end.t);
    assert.equal(still.roll, end.roll);
    await p.locator("#filmClose").click();
    await show();
    assert.ok(await p.locator("#landingFilm").isHidden());
  }
  await key("k");
  await key("Escape");
  await p.getByRole("button", { name: "立即飞行" }).click();
  await show();
  await p.keyboard.down("ArrowDown");
  await sim(5);
  await p.keyboard.up("ArrowDown");
  await shot("stall");
  await key("Space");
  const rescued = await sim(80);
  console.log(rescued);
  assert.ok(
    !rescued.crash &&
      !rescued.stall &&
      !rescued.ground &&
      rescued.mode === "hold",
  );
  await shot("recovered");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
