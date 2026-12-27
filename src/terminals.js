import { buildLax, replaceLaxBlock } from "./lax.js";
import * as T from "three";
import { group, slab, box, cyl, bake, rng } from "./mesh.js";
import { height, obstacle, blocked } from "./world.js";
import plans from "../data/field-plans.json";
import { aircraft } from "./aircraft.js";
import { fleet } from "./flight.js";

// Use one instance set for every field. Geometry is built only once, vanishes
// past the local approach and stays out of the simulation's runway volumes.
function parked(root, plan, r, models) {
  const transforms = [[], []],
    claimed = [];
  for (const [p, q] of plan.gates) {
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (l < 12) continue;
    const h = Math.atan2(q[0] - p[0], p[1] - q[1]);
    const x = q[0] - Math.sin(h) * 14,
      z = q[1] + Math.cos(h) * 14;
    if (
      claimed.some(([a, b]) => Math.hypot(x - a, z - b) < 47) ||
      blocked(x, z, r.y + 4) ||
      Math.abs(r.local(x, z)[1]) < 75
    )
      continue;
    if (Math.abs(height(x, z) - r.y) > 1) continue;
    claimed.push([x, z]);
    const m = new T.Matrix4().makeRotationY(-h);
    m.setPosition(x, r.y + 0.045, z);
    transforms[claimed.length % 2].push(m);
    obstacle(x, z, 10, 17, r.y + 12);
  }
  models.forEach((g, i) => {
    if (!transforms[i].length) return;
    g.traverse((part) => {
      if (!part.isMesh) return;
      const inst = new T.InstancedMesh(
        part.geometry,
        part.material,
        transforms[i].length,
      );
      const m = new T.Matrix4();
      transforms[i].forEach((t, j) =>
        inst.setMatrixAt(j, m.multiplyMatrices(t, part.matrixWorld)),
      );
      root.add(inst);
    });
  });
}
export function otherAirports(
  root,
  surfaces,
  destinations,
  paving,
  detailZone,
) {
  const random = rng(34126);
  const models = fleet.slice(0, 2).map((a) => {
    const { g } = aircraft(new T.Group(), a, true);
    g.updateMatrixWorld(true);
    return g;
  });
  for (const r of destinations.slice(1)) {
    const plan = plans[r.code],
      center = r.at(r.len / 2);
    if (!plan) continue;
    const field = detailZone(root, ...center, 22500),
      details = detailZone(field, ...center, 6700);
    const tarmac = paving(field, surfaces.asphalt),
      lines = paving(details, surfaces.paint),
      shoulder = paving(field, surfaces.shoulder);
    for (const [id, path] of plan.ways) {
      const w = r.len > 2500 ? 24 : 17;
      shoulder.band(path, w + 6, r.y + 0.013);
      tarmac.band(path, w, r.y + 0.032);
      lines.band(path, 0.24, r.y + 0.069);
      if (id && r.len > 2200)
        for (const k of [-1, 1])
          lines.band(path, 0.15, r.y + 0.071, k * (w * 0.5 - 0.43));
    }
    for (const p of plan.aprons) {
      if (p.length < 3) continue;
      const m = slab(field, surfaces.concrete, p, r.y + 0.048);
      m.castShadow = false;
    }
    if (plan.ways.length) {
      tarmac.finish();
      shoulder.finish();
      lines.finish();
    }
    const blocks = group(field),
      kit = group(details);
    for (const [kind, h, p] of plan.walls) {
      if (p.length < 3) continue;
      const xs = p.map((a) => a[0]),
        zs = p.map((a) => a[1]);
      const w = Math.max(...xs) - Math.min(...xs),
        d = Math.max(...zs) - Math.min(...zs);
      const x = Math.min(...xs) + w / 2,
        z = Math.min(...zs) + d / 2;
      const y = height(x, z),
        main = kind === "terminal",
        hangar = kind === "hangar";
      if (r.code === "KLAX" && replaceLaxBlock(x, z, kind)) continue;
      if (
        (w * d < 290 && !hangar) ||
        y < 0.5 ||
        Math.abs(r.local(x, z)[1]) < r.width / 2 + 5
      )
        continue;
      obstacle(x, z, w, d, y + h, p);
      if (w * d < 1050 && !main && !hangar) {
        box(
          blocks,
          random() > 0.5 ? 0xacaaa0 : 0x939393,
          x,
          y + h / 2 - 1,
          z,
          w * 0.85,
          h + 2,
          d * 0.85,
        );
        continue;
      }
      slab(
        blocks,
        main ? 0xbec7cf : hangar ? 0x9ea4a5 : 0xada9a4,
        p,
        y - 3,
        h + 3,
      );
      for (let j = 0; j < p.length; j++) {
        const [a, b] = p[j],
          [c, e] = p[(j + 1) % p.length],
          length = Math.hypot(a - c, b - e);
        if (length < 8) continue;
        const angle = -Math.atan2(e - b, c - a);
        const wall = group(kit, (a + c) / 2, y, (b + e) / 2);
        wall.rotation.y = angle;
        box(wall, 0xe0e0d9, 0, h - 0.24, 0, length + 0.35, 0.72, 0.95);
        if (hangar) {
          box(wall, 0x617079, 0, h * 0.388, 0, length * 0.84, h * 0.77, 0.31);
          for (let t = -0.4 * length; t < 0.42 * length; t += 6)
            box(wall, 0x949c9f, t, h * 0.388, 0, 0.16, h * 0.767, 0.35);
        } else {
          box(
            wall,
            main ? 0x355468 : 0x516f82,
            0,
            h * 0.56,
            0,
            length - 0.8,
            h * (main ? 0.57 : 0.237),
            0.32,
          );
          if (main) {
            box(wall, 0xb9c6c8, 0, h * 0.565, 0, length, 0.31, 0.5);
            box(wall, 0x9faab1, 0, h * 0.268, 0, length, 0.41, 1.97);
            for (let t = 1; t < length; t += 4.9)
              box(
                wall,
                0x8f9aa8,
                t - length * 0.5,
                h * 0.55,
                0,
                0.22,
                h * 0.567,
                0.71,
              );
          }
        }
      }
      if (w * d > 3500)
        for (let j = 0; j < 4; j++) {
          const X = x + (random() - 0.5) * w * 0.75,
            Z = z + (random() - 0.5) * d * 0.75;
          if (!blocked(X, Z, y + h - 0.2)) continue;
          box(kit, 0x818787, X, y + h + 0.66, Z, 4, 1.36, 2.55);
          cyl(kit, 0x434d51, X, y + h + 1.38, Z, 0.77, 0.77, 0.15, 9);
        }
    }
    for (const [x, z] of plan.towers) {
      if (r.code === "KLAX" && replaceLaxBlock(x, z, "tower")) continue;
      const h = r.len > 2300 ? 45 : 24;
      const t = group(blocks, x, r.y, z);
      cyl(t, 0xb6b9b8, 0, h * 0.5, 0, 4.6, 5.3, h, 10);
      cyl(t, 0x475869, 0, h + 0.5, 0, 7.3, 4.8, 4.1, 10);
      cyl(t, 0x173742, 0, h + 4.6, 0, 8.55, 6.1, 4.4, 10);
      cyl(t, 0xf6f3ec, 0, h + 7.05, 0, 8.96, 8.96, 0.81, 10);
      for (let j = -2; j <= 2; j++)
        cyl(t, 0x777d89, j * 2, h + 9, 0, 0.14, 0.14, 4 + random() * 3, 6);
      obstacle(x, z, 15, 15, h + r.y + 8);
    }
    for (const part of [blocks, kit]) {
      const m = bake(part, false);
      if (m) surfaces.coat(m.material, "FACADE");
    }
    if (r.code === "KLAX") buildLax(root, surfaces, r, plan, detailZone);
    parked(details, plan, r, models);
  }
}
