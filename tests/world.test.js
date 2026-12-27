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
  loader: { ".png": "dataurl", ".bin": "base64" },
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
