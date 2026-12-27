import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fleet,
  air,
  create,
  step,
  engage,
  runways,
  kt,
  rad,
} from "../src/flight.js";
import bay from "../data/bay.json" with { type: "json" };
const r = runways(bay.runways)[8],
  env = {
    height: () => 3,
    runway: (x, z) => {
      const [s, t] = r.local(x, z);
      return s >= 0 && s <= r.len && Math.abs(t) < 30 ? r : null;
    },
  };
function run(f, n, control) {
  for (let i = 0; i < n * 60 && !f.crash; i++) step(f, control(f), 1 / 60, env);
  return f;
}
for (const a of fleet) {
  test(a.name + " takeoff & climb", () => {
    const f = create(a, r, "runway");
    f.park = false;
    f.throttle = 1;
    run(f, 62, () => ({ pitch: f.ias >= a.vr && f.pitch < rad * 11 ? 1 : 0 }));

    assert.ok(!f.crash && !f.ground && f.y > 75);
  });
  test(a.name + " approach and stop", () => {
    const f = create(a, r, "final");
    engage(f, "app");
    run(f, 180, () => ({}));

    assert.ok(f.landed && f.park && !f.crash);
  });
}
test("density", () => assert.ok(air(11000).rho < 0.37));
test("approach without gear, hard contact and water collision", () => {
  for (const scenario of ["gear", "sink", "water", "bank"]) {
    const f = create(fleet[0], r, "final");
    [f.x, f.z] = r.at(320);
    f.y = scenario === "water" ? 0.01 : 3.01;
    f.vs = scenario === "sink" ? -8 : -2;
    if (scenario === "gear") f.gearPos = 0;
    if (scenario === "bank") f.bank = 0.5;
    step(f, {}, 1 / 60, scenario === "water" ? { height: () => 0 } : env);
    assert.match(
      f.crash.reason,
      { gear: /起落架/, sink: /下降/, water: /水面/, bank: /翼尖/ }[scenario],
    );
    assert.ok(f.crash.energy > 100);
  }
});
test("continued climb loses thrust and stops gaining altitude", () => {
  for (const a of fleet) {
    const f = create(a, r, "final");
    Object.assign(f, {
      y: 9000,
      throttle: 1,
      power: 1,
      speed: 205,
      vs: 0,
      pitch: 10 * rad,
      flaps: 0,
      flapPos: 0,
      gear: false,
      gearPos: 0,
    });
    let max = 0;
    run(f, 1800, () => {
      max = Math.max(max, f.y);
      return {};
    });
    assert.ok(
      !f.crash &&
        max > 10000 &&
        max < 18000 &&
        f.available < 0.3 &&
        Math.abs(f.vs) < 1,
      JSON.stringify([a.name, f.crash, max, f.vs]),
    );
  }
});
test("stall drops nose", () => {
  const f = create(fleet[0], r, "final");
  f.pitch = 0.45;
  const before = f.pitch;
  step(f, {}, 1 / 60, env);
  assert.ok(f.stall && f.pitch < before);
});
test("overspeed remains controllable and actual collision is detected", () => {
  const f = create(fleet[0], r, "final");
  f.speed = 270;
  run(f, 2, () => ({}));
  assert.equal(f.crash, null);
  assert.ok(f.speed > 0);
  const a = create(fleet[0], r, "final");
  step(a, {}, 1 / 90, { ...env, hit: () => true });
  assert.match(a.crash.reason, /建筑/);
});
