import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fleet,
  step,
  create,
  engage,
  recover,
  rad,
  kt,
} from "../src/flight.js";
import { regional } from "../src/fields.js";
import { contactForces } from "../src/traction.js";
const r = regional.find((row) => row.code === "KLAX").r;
const env = {
  height: () => r.y,
  runway: (x, z) => {
    const [s, t] = r.local(x, z);
    return s >= 0 && s <= r.len && Math.abs(t) <= r.width * 0.5 ? r : null;
  },
};
for (const a of fleet) {
  test(
    a.name + " sustained stall warning and recover without a restart",
    () => {
      const f = create(a, r, "final");
      Object.assign(f, {
        y: 1650,
        pitch: 0.48,
        speed: 93,
        vs: -15,
        flaps: 0,
        flapPos: 0,
        gear: false,
        gearPos: 0,
      });
      for (let j = 0; j < 90; j++) step(f, { pitch: 1 }, 1 / 90, env);
      assert.ok(f.stall && !f.crash);
      assert.match(f.warning, /失速/);
      const y = f.y,
        v = f.speed;
      recover(f);
      assert.equal(f.y, y);
      assert.equal(f.speed, v);
      for (let j = 0; j < 90 * 95; j++) step(f, {}, 1 / 90, env);
      assert.ok(f.autopilot === "hold" && !f.stall && !f.crash && !f.ground);
      assert.ok(Math.abs(f.vs) < 0.5);
    },
  );
  test(
    a.name + " high speed, gear and flap exceedances are recoverable",
    () => {
      const f = create(a, r, "final");
      Object.assign(f, {
        y: 9000,
        pitch: 0.036,
        speed: 315,
        gear: true,
        gearPos: 1,
      });
      let seen = false;
      for (let j = 0; j < 90 * 5; j++) {
        step(f, {}, 1 / 90, env);
        if (f.warning) seen = true;
      }
      assert.ok(seen && !f.crash && !f.ground);
    },
  );
  test(a.name + " same approach stops longer on wet runway", () => {
    const distances = [];
    for (const wet of [false, true]) {
      const f = create(a, r, "final");
      f.wet = wet;
      engage(f, "app");
      for (let j = 0; j < 90 * 220 && !f.park; j++) step(f, {}, 1 / 90, env);
      assert.ok(
        f.park &&
          !f.crash &&
          f.landed &&
          !f.landed.outside &&
          f.landed.remaining > 0,
      );
      distances.push(f.landed.roll);
    }
    console.log(a.name, "KLAX dry/wet metres", distances.map(Math.round));
    assert.ok(distances[1] > distances[0]);
  });
}
test("steering and wheel brakes share contact force", () => {
  const f = create(fleet[0], r, "runway");
  f.brake = true;
  f.park = false;
  f.steering = 0.97;
  const dry = contactForces(f, 55, -8.1, 9.81, 0, true);
  f.wet = true;
  const wet = contactForces(f, 55, -8.1, 9.81, 0, true);
  assert.ok(wet.turn < dry.turn && wet.brake < dry.brake && wet.limited);
});
test("flat off-field rollout, map edge and a tail scrape do not end the flight", () => {
  const f = create(fleet[1], r, "final");
  Object.assign(f, { y: r.y + 0.006, speed: 70, vs: -0.96 });
  for (let i = 0; i < 400; i++)
    step(f, { brake: true }, 1 / 90, {
      ...env,
      runway: () => null,
      rough: () => true,
    });
  assert.ok(f.landed.outside && !f.crash);
  const b = create(fleet[0], r, "final");
  b.x = 795000;
  step(b, {}, 1 / 90, env);
  assert.ok(!b.crash);
  const t = create(fleet[0], r, "runway");
  Object.assign(t, { park: false, pitch: rad * 14, speed: 46 });
  step(t, {}, 1 / 90, env);
  assert.ok(!t.crash && t.pitch <= 11.5 * rad);
});
