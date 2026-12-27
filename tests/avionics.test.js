import { test } from "node:test";
import assert from "node:assert/strict";
import { turn, pressureAltitude, setting } from "../src/avionics.js";
import {
  create,
  engage,
  step,
  kt,
  rad,
  fleet,
  runways,
  wrap,
  ft,
} from "../src/flight.js";
import geo from "../data/bay.json" with { type: "json" };
const r = runways(geo.runways)[8],
  env = { height: () => 3, runway: () => r };
function run(f, n, u = {}) {
  for (let i = 0; i < 90 * n; i++) step(f, u, 1 / 90, env);
  assert.equal(f.crash, null);
}
function cruise(a) {
  let f = create(a, r, "final");
  Object.assign(f, {
    y: 2600,
    speed: 148,
    vs: 0,
    gear: false,
    gearPos: 0,
    flaps: 0,
    flapPos: 0,
    pitch: 0.057,
    ias: 130,
  });
  engage(f, "hold");
  return f;
}
for (const a of fleet)
  test(a.name + " selected speed, course, altitude and climb rate", () => {
    const f = cruise(a);
    for (const [id, target] of [
      ["speed", 245],
      ["altitude", 10000],
      ["vs", 1000],
      ["heading", 35],
    ]) {
      const incr = ["vs", "altitude"].includes(id) ? 100 : 1;
      turn(f, id, (target - setting(f, id)) / incr);
    }
    run(f, 36);
    assert.ok(Math.abs(f.vs * 197 - 1000) < 75, "climb rate " + f.vs * 197);
    run(f, 145);
    assert.ok(Math.abs(f.ias * kt - 245) < 3, "speed " + f.ias * kt);
    assert.ok(Math.abs(wrap(f.h - 35 * rad) / rad) < 0.8, "HDG " + f.h / rad);
    assert.ok(Math.abs(f.y * ft - 10000) < 20, "alt " + f.y * ft);
    const old = f.throttle;
    turn(f, "athr");
    turn(f, "throttle", -2);
    run(f, 2);
    assert.equal(f.autopilot, "hold");
    assert.ok(f.throttle < old - 0.05);
  });
test("engine spooling, asymmetric thrust, loss of bus power and restart", () => {
  const f = create(fleet[0], r),
    s = f.systems;
  turn(f, "battery");
  turn(f, "engineLeft");
  run(f, 7);
  assert.equal(s.spoolLeft, 0);
  assert.ok(s.bus && s.spoolRight === 1);
  turn(f, "park");
  turn(f, "throttle", 5);
  run(f, 5);
  assert.ok(f.speed > 0 && f.h < Math.PI);
  turn(f, "engineRight");
  run(f, 6);
  assert.ok(!s.bus && s.spoolRight === 0);
  assert.ok(turn(f, "engineLeft").includes("电源"));
  turn(f, "battery");
  run(f, 0.1);
  turn(f, "engineLeft");
  turn(f, "engineRight");
  run(f, 8);
  assert.ok(s.bus && s.spoolLeft === 1 && s.spoolRight === 1);
});
test("power cut drops AP, chronometer, pressure setting and ground gear lock", () => {
  const f = cruise(fleet[2]),
    s = f.systems;
  const before = pressureAltitude(f);
  turn(f, "baro", 5);
  assert.equal(pressureAltitude(f) - before, 135);
  for (const id of ["running", "battery", "genLeft", "genRight"]) turn(f, id);
  run(f, 1.1);
  assert.equal(f.autopilot, "");
  assert.ok(!s.bus);
  turn(f, "battery");
  run(f, 1);
  assert.ok(s.bus && s.chrono > 1);
  turn(f, "running", -1);
  assert.equal(s.chrono, 0);
  const ground = create(fleet[1], r);
  turn(ground, "gear");
  assert.ok(ground.gear);
});
test("spoiler extension adds drag and reduces lift", () => {
  const a = cruise(fleet[3]),
    b = cruise(fleet[3]);
  engage(a, "");
  engage(b, "");
  turn(a, "spoilers");
  run(a, 0.5);
  run(b, 0.5);
  assert.ok(a.speed < b.speed && a.vs < b.vs);
});
test("autobrake settings change stopping distance", () => {
  const d = [1, 2, 3].map((mode) => {
    const f = create(fleet[3], r, "runway");
    Object.assign(f, { landed: {}, speed: 55, park: false });
    f.systems.autobrake = mode;
    run(f, 60);
    assert.ok(f.park && f.speed === 0);
    return f.distance;
  });
  assert.ok(d[0] > d[1] && d[1] > d[2]);
});
