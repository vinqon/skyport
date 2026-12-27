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
window.stages=()=>{
 action('Digit1');walk(0);action('KeyE');fly(0);action('KeyB');action('KeyM')
 const route=routes[0]
 let cleared=false
 window.advance=(stage)=>{
 const f=flight
 let n
 for(let i=0;i<7800;i++){
 n=guide(f,route)
 if(f.crash)throw Error(f.crash.reason)
 if(stage==='c'&&n.phase==='C'&&n.s>600)break
 if(n.phase==='C2'&&n.hold<=14&&f.speed<.15){cleared=true;if(stage==='stop')break}
 if(stage==='aligned'&&n.onStrip&&n.sRunway>237)break
 if(stage==='air'&&!f.ground&&f.y>160)break
 const [x,z]=n.onStrip?route.r.at(n.sRunway+Math.max(38,f.speed*2)):route.at(n.s+17)
 const a=Math.atan2(x-f.x,f.z-z)-f.h
 const err=Math.atan2(Math.sin(a),Math.cos(a))
 const stop=n.phase==='C2'&&n.hold<=14&&!cleared
 key.clear()
 if(Math.abs(err-f.steering*.043)>.009)key.add(err>f.steering*.043?'KeyD':'KeyA')
 if(stop)key.add('Space');else key.add('KeyW')
 if(f.ias>=f.a.vr&&f.pitch<10.6*rad)key.add('ArrowDown')
 elapsed+=.1;fly(.1)
 }
 key.clear()
 changeView(stage==='c'||stage==='air'?1:0)
 last=0;frame(performance.now())
 return {phase:n.phase,distance:f.distance,alt:f.y,hold:n.hold,ground:f.ground,crash:f.crash,code:f.r.code}
 }
 window.routeFrame=stage=>{
 const f=flight
 if(stage==='start')action('KeyT')
 if(!f.tour)throw Error('autoflight not armed: '+JSON.stringify(nav))
 for(let i=0;i<11000&&!f.park;i++){
  if(f.crash)throw Error(f.crash.reason)
  if(stage==='start'&&!f.ground&&f.y>148)break
  if(stage==='enroute'&&f.leg>=2)break
  if(stage==='approach'&&f.autopilot==='app'&&f.agl<215)break
  elapsed+=.5;fly(.5)
 }
 changeView(stage==='approach'?0:1);last=0;frame(performance.now())
 return {code:f.landed?.runway.code||f.r.code,alt:f.y,dist:f.distance,park:f.park,ground:f.ground,phase:f.autopilot,sink:f.landed?.vs,crash:f.crash}
 }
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
  "cache/route-driver.html",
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
  await p.goto("file://" + resolve("cache/route-driver.html"));
  for (const code of [
    "KSMF",
    "KMRY",
    "KRNO",
    "KTVL",
    "KMER",
    "KFAT",
    "KSBP",
    "KSMX",
    "KSBA",
    "KLAX",
    "KLGB",
    "KSNA",
    "KSAN",
  ]) {
    await p.evaluate(() => window.stages());
    await p.locator("button.field").filter({ hasText: code }).click();
    await p.getByRole("button", { name: "返回驾驶" }).click();
    const save = async (stage) =>
      p.screenshot({
        path: "cache/" + code + "-" + stage + ".jpg",
        quality: 94,
      });
    for (const stage of ["c", "stop", "aligned"]) {
      const v = await p.evaluate((stage) => window.advance(stage), stage);
      assert.equal(v.code, code);
      assert.ok(!v.crash && v.ground);
      if (stage === "stop") assert.ok(v.hold > 0 && v.hold < 15);
      if (stage === "aligned")
        assert.ok(v.distance > 2350 && v.phase === "28R");
      console.log(code, stage, v);
      await save(stage);
    }
    for (const stage of ["start", "enroute", "approach", "landed"]) {
      const v = await p.evaluate((stage) => window.routeFrame(stage), stage);
      console.log(code, stage, v);
      assert.equal(v.code, code);
      assert.equal(v.crash, null);
      if (stage === "landed")
        assert.ok(v.park && v.ground && v.dist > 100000 && v.sink > -4.5);
      else assert.ok(!v.ground);
      await save(stage);
    }
    await p.keyboard.press("j");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
