import { box, group, rod, bake, cyl, rng } from "./mesh.js";
import { obstacle } from "./world.js";
const red = 0xb73d20,
  steel = 0x82939f,
  road = 0x49525a,
  concrete = 0xa3a4a4,
  white = 0xf3f2eb;
const random = rng(443);
function alignment(scene, x, z, X, Z) {
  const L = Math.hypot(X - x, Z - z),
    yaw = Math.atan2(X - x, Z - z);
  const g = group(scene, x, 0, z);
  g.rotation.y = yaw;
  const hazard = (s, bottom, top, w = 38, d = 25, o = 0) =>
    obstacle(
      x + Math.sin(yaw) * s + Math.cos(yaw) * o,
      z + Math.cos(yaw) * s - Math.sin(yaw) * o,
      w,
      d,
      top,
      undefined,
      bottom,
    );
  return { g, L, hazard };
}
function traffic(g, z, y, width) {
  for (const k of [-1, 1]) {
    const x = (3 + random() * (width * 0.4 - 3)) * k;
    box(
      g,
      [0xf4f1da, 0x294459, 0xd7d6d3, 0x9c452b][Math.floor(random() * 4)],
      x,
      y + 0.82,
      z,
      2,
      1.45,
      4.8,
    );
    box(g, road, x, y + 1.56, z, 1.72, 0.16, 2.2);
  }
}
function suspension(scene, x, z, X, Z, golden) {
  const { g, L, hazard } = alignment(scene, x, z, X, Z);
  const col = golden ? red : steel,
    y = golden ? 76 : 68,
    top = golden ? 227 : 160,
    w = golden ? 13.2 : 11.7;
  const offset = (L - (golden ? 1280 : 704)) / 2;
  box(g, road, 0, y - 0.95, L * 0.5, w * 2, 1.88, L);
  if (!golden) box(g, road, 0, y - 9, L * 0.5, w * 2, 1.43, L);
  for (let j = -2; j <= 2; j++)
    box(
      g,
      j === 0 ? 0xeabd40 : white,
      j * 3.72,
      y + 0.018,
      L * 0.5,
      0.18,
      0.04,
      L,
    );
  for (let s = 0; s < L; s += 19) {
    hazard(s, y - 10, y + 3, 32, 32);
    if (random() > 0.36) traffic(g, s, y, w * 2);
  }
  for (const end of [0, L]) {
    const anchor = end === 0 ? 1 : -1;
    box(g, concrete, 0, (y - 4) * 0.5, end, 39, y - 4, 28);
    box(g, col, 0, y + 1, end, 40, 12, 18);
    hazard(end, 0, y + 7, 42, 42);
    for (const k of [-1, 1])
      box(g, concrete, k * w, y + 2, end + anchor * 8, 6, 17, 16);
  }
  const curve = (s) => {
    if (s > L / 2) s = L - s;
    if (s < offset) return y + 4 + (top - y - 7) * (s / offset) ** 1.7;
    return y + 8 + (top - y - 11) * ((s - L / 2) / (offset - L / 2)) ** 2;
  };
  for (const k of [-1, 1]) {
    const a = k * w;
    box(g, col, a, y - 9, L * 0.5, 0.98, 1.46, L);
    box(g, col, a, y + 0.44, L * 0.5, 0.96, 2.4, L);
    const n = Math.round(L / 15);
    for (let i = 0; i < n; i++) {
      const s = (i * L) / n,
        t = ((i + 1) * L) / n,
        h = curve(s);
      rod(g, col, [a, h, s], [a, curve(t), t], golden ? 0.88 : 0.72, 6);
      rod(g, col, [a, y - 8, s], [a, y - 0.56, t], 0.4, 4);
      box(g, col, a, (y + h) / 2, s, 0.44, h - y, 0.44);
      box(g, col, a, y - 4, s, 0.61, 9, 0.61);
      hazard(s, y, h, 3, 4, a);
      if (i % 4 === 0) {
        box(g, col, a, y + 4, s, 0.25, 8, 0.25);
        box(g, white, a - 0.7 * k, y + 8, s, 1.6, 0.36, 0.56);
      }
    }
  }
  for (const s of [offset, L - offset]) {
    cyl(g, concrete, 0, 3, s, 20, 22, 8, 12).scale.z = 0.68;
    box(g, col, 0, y - 7, s, 2 * w + 4, 7, 11);
    hazard(s, 0, y, 41, 38);
    for (const k of [-1, 1]) {
      const a = k * w;
      for (let j = 0; j < 5; j++) {
        const h = (top - 7) / 5;
        box(g, col, a, 7 + h * (j + 0.5), s, 7.7 - 0.67 * j, h, 12 - j);
        for (let sign of [-1, 1])
          box(
            g,
            col,
            a + k * (3.4 - 0.31 * j),
            7 + h * (j + 0.5),
            s + sign * (5.6 - j * 0.48),
            1.2,
            h,
            1.4,
          );
      }
      if (golden) {
        for (const edge of [-1, 1])
          for (let j = 0; j < 5; j++) {
            const h = (top - 7) / 5;
            for (const r of [-1, 1]) {
              box(
                g,
                0x892212,
                a + r * (3.8 - 0.335 * j),
                7 + h * (j + 0.5),
                s + edge * (3.9 - 0.43 * j),
                0.42,
                h,
                0.53,
              );
              box(
                g,
                0xda4e29,
                a + r * 1.8,
                7 + h * (j + 0.5),
                s + edge * (6 - 0.5 * j),
                0.48,
                h,
                0.53,
              );
            }
            box(g, 0x912b1b, a, 7 + h * j, s, 8.18 - 0.67 * j, 0.45, 12.4 - j);
          }
        box(g, 0x912b1b, a, top + 0.15, s, 5.5, 0.32, 8.3);
      }
      box(g, white, a, top + 0.28, s, 0.72, 0.62, 0.72);
      hazard(s, 0, top, 11, 14, a);
    }
    if (golden) {
      for (const h of [22, 54, 100, 131, 162, 192, 219]) {
        box(g, col, 0, h, s, w * 2, 6, 6);
        box(g, col, 0, h + 3, s, w * 2, 1.1, 8);
        box(g, 0x8d2418, 0, h - 3, s, w * 2, 1.1, 8);
        for (const k of [-1, 1])
          for (let j = -6; j < 7; j += 3) {
            box(g, 0x8d2418, j, h, s + 3 * k, 0.37, 5, 0.22);
          }
        hazard(s, h - 4, h + 4, 28, 14);
      }
    } else {
      for (let i = 0; i < 8; i++) {
        const h = 8 + i * 18.9;
        for (const k of [-1, 1])
          rod(g, col, [k * w, h, s], [-k * w, h + 18.9, s], 1.14, 4);
        box(g, col, 0, h, s, w * 2, 1.6, 3);
      }
    }
  }
  bake(g, false);
}
function skyway(scene) {
  const { g, L, hazard } = alignment(scene, 1160, -21540, 4170, -22424);
  const pier = 330;
  const deck = (s) => Math.max(8, 59 - Math.max(0, s - 720) * 0.022);
  for (let i = 0; i < L; i += 60) {
    const y = deck(i),
      y2 = deck(i + 60);
    for (const k of [-1, 1]) {
      const x = k * 16;
      box(g, concrete, x, y / 2 - 2, i, 7, y - 2, 6);
      box(g, concrete, x, (y + y2) / 2 - 2, i + 30, 27, 4.2, 60.5).rotation.x =
        Math.atan2(y - y2, 60);
      box(g, road, x, (y + y2) / 2 + 0.16, i + 30, 24, 0.36, 60.5).rotation.x =
        Math.atan2(y - y2, 60);
      traffic(g, i + 20, y + 0.2, 57);
    }
    for (let j = 0; j < 60; j += 18) hazard(i + j, y - 5, y + 3, 30, 66);
    hazard(i, 0, y, 9, 62);
  }
  for (const k of [-1, 1]) {
    for (const j of [-1, 1])
      rod(g, white, [k * 8, 1, pier + 8 * j], [k * 3, 160, pier + 3 * j], 3, 6);
    for (let q = 0; q < 4; q++) box(g, white, 0, 68 + 22 * q, pier, 10, 4, 10);
    for (const dir of [-1, 1]) {
      const length = dir > 0 ? 405 : 180;
      const p = (t) => [
        k * (4 + t * 25),
        161 - 98 * (1 - (1 - t) ** 2),
        pier + dir * length * t,
      ];
      for (let j = 0; j < 24; j++) {
        const u = j / 24,
          v = (j + 1) / 24;
        rod(g, white, p(u), p(v), 0.88, 6);
        rod(g, white, p(v), [k * 29, 59, pier + dir * length * v], 0.31, 5);
      }
    }
  }
  hazard(pier, 0, 161, 24, 19);
  bake(g, false);
}
function viaduct(scene, x, z, X, Z, y, h, color) {
  const { g, L, hazard } = alignment(scene, x, z, X, Z);
  box(g, road, 0, (y + h) / 2 - 1.1, L / 2, 28, 2.2, L).rotation.x = Math.atan2(
    y - h,
    L,
  );
  for (let k of [-1, 1])
    box(g, color, 13.8 * k, (y + h) / 2 - 0.8, L / 2, 1.2, 4, L).rotation.x =
      Math.atan2(y - h, L);
  for (let s = 0; s < L; s += 19) {
    const level = y + ((h - y) * s) / L;
    hazard(s, level - 3, level + 2, 30, 30);
    if (s % 76 === 0) {
      for (let k of [-1, 1]) box(g, color, 11 * k, level * 0.5, s, 3, level, 4);
      hazard(s, 0, level, 31, 8);
    }
  }
  bake(g, false);
}
export function bridges(scene) {
  suspension(scene, -8959, -20878, -9199, -22810, true);
  viaduct(scene, -9199, -22810, -9295, -23372, 76, 84, red);
  viaduct(scene, -8959, -20878, -8855, -20435, 76, 60, red);
  suspension(scene, -1392, -18443, -313, -19709, false);
  suspension(scene, -313, -19709, 766, -20976, false);
  viaduct(scene, 925, -21140, 1160, -21540, 67, 59, concrete);
  skyway(scene);
}
