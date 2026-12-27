import plan from "../data/marina.json" with { type: "json" };
import { box, group, rod, slab, bake, cyl, rng } from "./mesh.js";
import { height, obstacle } from "./world.js";
const paint = [0xe6dfcf, 0xe4d2ae, 0x9baab0, 0xba6f52, 0x6b8c94];
const random = rng(572);
function anchor(g, p, y, h, color) {
  const xx = p.map((v) => v[0]),
    zz = p.map((v) => v[1]);
  const x = Math.min(...xx),
    z = Math.min(...zz),
    w = Math.max(...xx) - x,
    d = Math.max(...zz) - z;
  slab(g, color, p, y, h);
  obstacle(x + w / 2, z + d / 2, w, d, y + h, p);
}
// Floating pontoons follow mapped centre lines. Vessel layouts are illustrative.
function boats(g, A, B) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const theta = Math.atan2(A[1] - B[1], B[0] - A[0]);
  const row = group(g, (A[0] + B[0]) * 0.5, 0, (A[1] + B[1]) * 0.5);
  row.rotation.y = theta;
  box(row, 0xc1b7a4, 0, 0.68, 0, l, 1, 2.2);
  for (let x = 3 - l * 0.5; x < l * 0.5 - 3; x += 8.7) {
    for (const k of [-1, 1]) {
      if (random() < 0.23) continue;
      const z = k * 8.3,
        X = A[0] + Math.cos(theta) * (x + l / 2) + Math.sin(theta) * z,
        Z = A[1] - Math.sin(theta) * (x + l / 2) + Math.cos(theta) * z;
      if (height(X, Z) > 0.3) continue;
      const boat = group(row, x, 0, z);
      boat.rotation.y = k < 0 ? Math.PI : 0;
      const size = 8.8 + random() * 4;
      slab(
        boat,
        0xe7e8e1,
        [
          [-1.5, -size * 0.5],
          [1.5, -size * 0.5],
          [1.73, 0.14 * size],
          [1.26, size * 0.34],
          [0, size * 0.5],
          [-1.26, size * 0.34],
          [-1.73, 0.14 * size],
        ],
        0.1,
        1.29,
      );
      box(
        boat,
        random() < 0.55 ? 0x30556a : 0xc3c2be,
        0,
        1.52,
        -0.65,
        2.35,
        1,
        4.55,
      );
      box(boat, 0xf9faf5, 0, 2.04, -0.42, 2.22, 0.145, 3.18);
      const h = 7 + random() * 7.3;
      if (random() < 0.83) {
        rod(boat, 0xeae6dc, [0, 1, 0], [0, h, 0], 0.092, 5);
        rod(boat, 0x9b9791, [0, h - 0.3, 0], [0, 1, 4], 0.034, 3);
      }
      obstacle(X, Z, 3, 7, h);
    }
  }
}
export function marina(scene) {
  const root = group(scene);
  for (const p of plan.pier) {
    anchor(root, p, 3.7, 1.35, 0x918675);
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i],
        [a, b] = p[(i + 1) % p.length];
      const len = Math.hypot(a - x, b - z);
      rod(root, 0x544835, [x, 5, z], [a, 5, b], 0.28);
      for (let j = 0; j < len; j += 12) {
        cyl(
          root,
          0x574a35,
          x + ((a - x) * j) / len,
          2.42,
          z + ((b - z) * j) / len,
          0.56,
          0.61,
          5.4,
          7,
        );
      }
    }
  }
  for (const p of plan.sheds) {
    const h = 5 + random() * 5;
    anchor(root, p, 5, h, paint[Math.floor(random() * 5)]);
    slab(root, random() > 0.54 ? 0x7c675d : 0x947d61, p, 5 + h, 0.44);
  }
  for (const pts of plan.floats)
    for (let i = 1; i < pts.length; i++) boats(root, pts[i - 1], pts[i]);
  boats(root, [42480, 112324], [42603, 112271]);
  boats(root, [42502, 112379], [42595, 112339]);
  for (const [[x, z], [a, b]] of [
    [
      [42446, 112173],
      [42564, 112177],
    ],
    [
      [42564, 112177],
      [42831, 112281],
    ],
    [
      [42660, 112702],
      [42846, 112807],
    ],
    [
      [42579, 112883],
      [42700, 112949],
    ],
  ]) {
    const l = Math.hypot(a - x, b - z);
    const jetty = group(root, (x + a) / 2, 0, (z + b) / 2);
    jetty.rotation.y = Math.atan2(z - b, a - x);
    box(jetty, 0x837e73, 0, 1.26, 0, l, 3.85, 8.1);
    for (let i = 0; i < l; i += 3.5) {
      for (const k of [-1, 1]) {
        const rock = box(
          jetty,
          random() > 0.5 ? 0x6e6554 : 0x686567,
          i - l * 0.5,
          0.8 + random(),
          k * (4.2 + random() * 1.24),
          3.9,
          2.4,
          3.4,
        );
        rock.rotation.set(0.57 * random(), random(), random() * 0.8);
      }
      obstacle(x + ((a - x) * i) / l, z + ((b - z) * i) / l, 10, 10, 4);
    }
  }
  cyl(root, 0xfaf5db, 42828, 7, 112280, 1.2, 2.4, 11, 9);
  cyl(root, 0xb43d32, 42828, 13, 112280, 1.7, 1.7, 2.3, 9);
  bake(root, false);
}
