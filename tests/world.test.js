import { test } from "node:test";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { fleet, create, step, engage, rad, tourPilot } from "../src/flight.js";
// Run with the exact elevation sampler and all rendered collision volumes.
const output = await build({
  stdin: {
    contents: `export * from './src/world.js';export {airport} from './src/airport.js';export {Scene} from 'three'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  loader: { ".jpg": "dataurl", ".png": "dataurl", ".bin": "base64" },
  format: "cjs",
  platform: "node",
  plugins: [
    {
      name: "raw",
      setup(ctx) {
        ctx.onResolve({ filter: /^fflate$/ }, () => ({
          path: "raw",
          namespace: "test",
        }));
        ctx.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: "export const unzlibSync=a=>a",
        }));
      },
    },
  ],
});
const mod = { exports: {} };
new Function("module", output.outputFiles[0].text)(mod);
const { airport, Scene, destinations, env, height } = mod.exports;
const ctx = new Proxy(
  {
    createImageData: () => ({ data: { set() {} } }),
    measureText: () => ({ width: 90 }),
  },
  { get: (t, k) => t[k] || (() => {}) },
);
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
airport(new Scene());
const r = destinations[0];
for (const a of fleet) {
  test(a.name + " stand", () => {
    const f = create(a, r);
    step(f, {}, 1 / 90, env);
    assert.ok(f.ground && !f.crash && f.y === 3, JSON.stringify(f.crash));
  });
  test(a.name + " actual 28R", () => {
    const f = create(a, r, "runway");
    f.park = false;
    f.throttle = 1;
    for (let i = 0; i < 90 * 82; i++)
      step(
        f,
        { pitch: f.ias >= a.vr && f.pitch < rad * 10 ? 1 : 0 },
        1 / 90,
        env,
      );
    assert.ok(
      !f.ground && !f.crash && f.y > 200,
      JSON.stringify([f.crash, f.x, f.z, f.y]),
    );
  });
  for (const dest of destinations)
    test(a.name + " " + dest.code + " touchdown", () => {
      const f = create(a, dest, "final");
      engage(f, "app");
      for (let i = 0; i < 90 * 180; i++) step(f, {}, 1 / 90, env);
      assert.ok(
        !f.crash && f.park && f.landed,
        JSON.stringify([f.crash, f.x, f.z, f.y]),
      );
    });
}
for (const a of fleet)
  test(a.name + " continuous SFO circuit", () => {
    const f = create(a, r, "runway");
    for (let i = 0; (i < 90 * 1600 && !f.park) || i === 0; i++) {
      step(f, tourPilot(f), 1 / 90, env);
      if (f.crash) break;
    }
    assert.ok(
      f.landed && !f.crash && f.park,
      JSON.stringify([f.leg, f.crash, f.x, f.z, f.y, f.h, f.ias, f.pitch]),
    );
  });
import { taxiRoute, guide } from "../src/taxi.js";
import data from "../data/bay.json" with { type: "json" };
import { clamp, wrap } from "../src/flight.js";
for (const a of fleet)
  test(a.name + " manual departure from stand through C and C2", () => {
    const route = taxiRoute(a, r, data);
    const f = create(a, r);
    f.park = false;
    let max = 0,
      cleared = false,
      roll = 0;
    // A simulated pilot uses only left/right keys, throttle and brakes, no position edits.
    for (let i = 0; i < 90 * 900 && !f.crash; i++) {
      const n = guide(f, route);
      if (i % 9 === 0) {
        const [x, z] = n.onStrip
          ? r.at(n.sRunway + Math.max(38, f.speed * 2))
          : route.at(n.s + 17);
        const angle = wrap(Math.atan2(x - f.x, f.z - z) - f.h);
        roll =
          Math.abs(angle - f.steering * 0.043) < 0.009
            ? 0
            : Math.sign(angle - f.steering * 0.043);
      }
      if (!f.ground) break;
      if (n.phase === "C2" && n.hold <= 14 && f.speed < 0.15) cleared = true;
      const stop = n.phase === "C2" && n.hold <= 14 && !cleared;
      step(
        f,
        {
          roll,
          thrust: stop ? -1 : 1,
          brake: stop,
          pitch: f.ias >= a.vr && f.pitch < 10.6 * rad ? 1 : 0,
        },
        1 / 90,
        env,
      );
      if (f.taxiAssist) max = Math.max(max, n.dist);
    }
    assert.ok(
      cleared && !f.crash && !f.ground && f.distance > 3500 && max < 10,
      JSON.stringify([f.crash, f.x, f.z, f.speed, cleared, max, f.distance]),
    );
  });
for (const arrival of destinations.slice(1))
  for (const a of fleet) {
    test(a.name + " continuous arrival " + arrival.code, () => {
      const f = create(a, r, "runway");
      f.r = arrival;
      f.departure = r;
      f.tour = true;
      let low = Infinity,
        aboveValley = Infinity;
      for (let i = 0; i < 90 * 5550; i++) {
        const u = tourPilot(f);
        step(f, u, 1 / 90, env);
        if (f.x > 232000 && f.x < 252000 && f.z < -5000 && f.z > -19500)
          aboveValley = Math.min(aboveValley, f.agl);
        if (f.y > 650 && f.autopilot === "tour") low = Math.min(low, f.agl);
        if (f.crash || f.park) break;
      }
      if (arrival.code === "KFAT") {
        assert.ok(
          Number.isFinite(aboveValley) && aboveValley > 450,
          "Valley terrain clearance " + aboveValley,
        );
        console.log(a.name, "Yosemite min AGL", Math.floor(aboveValley));
      }
      assert.ok(
        f.landed &&
          f.park &&
          !f.crash &&
          low > 55 &&
          f.landed.runway.code === arrival.code,
        JSON.stringify({
          a: a.name,
          code: arrival.code,
          crash: f.crash,
          low,
          x: f.x,
          z: f.z,
          h: f.h,
          y: f.y,
          leg: f.leg,
          km: f.distance / 1000,
        }),
      );
    });
  }
test("Every primary runway centreline and its shoulders are dry and grade-matched", () => {
  for (const r of destinations) {
    for (let x = 0; x <= r.len; x += 5)
      for (const t of [-r.width * 0.46, 0, r.width * 0.46]) {
        const pos = r.at(x, t);
        assert.equal(env.water(...pos), false, r.code + " " + pos);
        assert.ok(Math.abs(height(...pos) - r.y) < 0.03, r.code + " " + pos);
      }
  }
});
test("Monterey, East Bay and Delta distinguish farmland and open water", () => {
  for (const [x, z] of [
    [44000, 110600],
    [-9000, -21300],
    [14513, -9050],
  ]) {
    assert.equal(env.water(x, z), true);
    assert.equal(height(x, z), 0);
  }
  for (const [x, z] of [
    [60000, -49300],
    [-2000, -18100],
    [97500, -33600],
  ]) {
    assert.equal(env.water(x, z), false);
    assert.ok(height(x, z) > 0);
  }
});
test("Tahoe shoreline and water collision height", () => {
  assert.equal(env.water(209600, -163000), true);
  assert.equal(height(209600, -163000), 1897);
  for (const code of ["KMHR", "KTVL", "KTRK", "KRNO"]) {
    const runway = destinations.find((r) => r.code === code);
    const [x, z] = runway.at(400);
    assert.equal(env.water(x, z), false, code);
    assert.ok(Math.abs(height(x, z) - runway.y) < 2, code);
  }
});

test("Yosemite cliff relief and valley river agree with southern mask", () => {
  const floor = height(240190, -11300);
  assert.ok(floor > 1150 && floor < 1350);
  assert.ok(height(250810, -14088) - floor > 1100);
  const strip = Array.from({ length: 301 }, (_, k) =>
    env.water(242500, -13600 + k * 7),
  );
  assert.ok(strip.includes(true) && strip.includes(false));
});
test("Pacific coast resolves ocean, Morro Rock and both airport thresholds", () => {
  for (const [x, z] of [
    [41400, 138735],
    [130500, 249900],
    [82000, 216000],
  ]) {
    assert.equal(env.water(x, z), true, JSON.stringify([x, z]));
    assert.equal(height(x, z), 0);
  }
  assert.ok(height(133030, 249840) > 98);
  assert.ok(!env.water(133030, 249840));
  for (const code of ["KSBP", "KSMX"]) {
    const runway = destinations.find((r) => r.code === code);
    assert.equal(height(...runway.at(runway.len / 2)), runway.y);
    assert.ok(height(...runway.at(-8000)) < runway.y + 435);
  }
});
